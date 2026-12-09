/**
 * Seeds demo restaurants (one per template) into the configured Supabase project.
 *   npm run db:seed-demo
 * Idempotent: existing demo users are deleted (cascading their data) and recreated.
 * Each demo gets a cashier (PIN), a pantry with recipes, a month of simulated paid
 * orders, running costs and a few open orders so every dashboard page has data.
 * Credentials are written ONLY to demo-accounts.local.md (git-ignored), never printed.
 */
import { randomBytes, randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { hashPin } from "../src/lib/pos-crypto";
import { DEMO_RESTAURANTS, LEGACY_DEMO_KEYS, type DemoRestaurant } from "./demo-data";

config({ path: ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const TZ = process.env.ANALYTICS_TIMEZONE || "Asia/Baghdad";
const HISTORY_DAYS = 30;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required in .env.local");
  process.exit(1);
}

const admin = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(email: string) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
function must<T>(res: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

/** Local date (YYYY-MM-DD) in the analytics timezone, `offset` days from today. */
function localDay(offset: number): string {
  const d = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/** Instant for a local wall-clock time on a local date (Baghdad has no DST: fixed offset). */
function localInstant(day: string, hour: number, minute: number): Date {
  const probe = new Date(`${day}T12:00:00Z`);
  const local = new Date(probe.toLocaleString("en-US", { timeZone: TZ }));
  const offsetMs = local.getTime() - probe.getTime();
  return new Date(Date.parse(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`) - offsetMs);
}

type Product = { id: string; price: number; is_featured: boolean; variants: string[]; addons: string[] };

async function loadProducts(restaurantId: string) {
  const prods = must(await admin.from("products").select("id, name_en, price, is_featured, is_available").eq("restaurant_id", restaurantId), "products");
  const opts = must(await admin.from("product_options").select("id, product_id, kind").eq("restaurant_id", restaurantId), "options");
  const byName = new Map(prods.map((p) => [p.name_en ?? "", p.id]));
  const sellable: Product[] = prods
    .filter((p) => p.is_available)
    .map((p) => ({
      id: p.id,
      price: Number(p.price),
      is_featured: p.is_featured,
      variants: opts.filter((o) => o.product_id === p.id && o.kind === "variant").map((o) => o.id),
      addons: opts.filter((o) => o.product_id === p.id && o.kind === "addon").map((o) => o.id),
    }));
  return { byName, sellable };
}

function randomItems(products: Product[]) {
  const weighted = products.flatMap((p) => (p.is_featured ? [p, p, p] : [p]));
  const lines = new Map<string, { product_id: string; variant_id: string | null; addon_ids: string[]; quantity: number }>();
  const count = randomInt(1, 4);
  for (let i = 0; i < count; i++) {
    const p = pickOne(weighted);
    const variant = p.variants.length ? pickOne(p.variants) : null;
    const addons = p.addons.length && Math.random() < 0.2 ? [pickOne(p.addons)] : [];
    const key = `${p.id}|${variant}|${addons.join(",")}`;
    const existing = lines.get(key);
    if (existing) existing.quantity = Math.min(9, existing.quantity + 1);
    else lines.set(key, { product_id: p.id, variant_id: variant, addon_ids: addons, quantity: Math.random() < 0.8 ? 1 : 2 });
  }
  return [...lines.values()];
}

async function placeOrder(restaurantId: string, staffId: string, products: Product[], table: string | null) {
  const source = Math.random() < 0.35 ? "qr" : "pos";
  const placed = must(
    await admin.rpc("place_order", {
      p_restaurant_id: restaurantId,
      p_source: source,
      p_items: randomItems(products),
      p_table: table,
      p_note: null,
      p_staff_id: source === "pos" ? staffId : null,
      p_tz: TZ,
    }),
    "place_order",
  ) as { id: string; number: number; total: number };
  return placed;
}

async function simulateHistory(d: DemoRestaurant, restaurantId: string, staffId: string, products: Product[]) {
  const step = d.currency === "USD" ? 1 : 250;
  let orders = 0;
  for (let offset = -(HISTORY_DAYS - 1); offset <= 0; offset++) {
    const day = localDay(offset);
    const weekend = [4, 5].includes(new Date(`${day}T12:00:00Z`).getUTCDay()); // Thu/Fri busier
    let n = Math.round(rand(d.ordersPerDay[0], d.ordersPerDay[1]) * (weekend ? 1.35 : 1));
    if (offset === 0) n = Math.max(3, Math.round(n * 0.45));
    for (let i = 0; i < n; i++) {
      const table = Math.random() < 0.6 ? String(randomInt(1, 19)) : null;
      // Every order is placed "today" then moved to its day, so number each day explicitly.
      const placed = await placeOrder(restaurantId, staffId, products, table);
      const hour = Math.min(23, Math.floor(rand(11, 23.5)));
      const created = localInstant(day, hour, randomInt(0, 60));
      if (offset === 0 && created.getTime() > Date.now()) created.setTime(Date.now() - randomInt(20, 240) * 60_000);
      const paid = new Date(created.getTime() + randomInt(20, 65) * 60_000);
      if (Math.random() < 0.04) {
        must(await admin.rpc("cancel_order", { p_restaurant_id: restaurantId, p_order_id: placed.id, p_reason: "Guest left" }), "cancel_order");
        must(await admin.from("orders").update({ number: i + 1, created_at: created.toISOString(), cancelled_at: paid.toISOString(), business_date: day }).eq("id", placed.id), "backdate");
      } else {
        const discount = Math.random() < 0.1 ? Math.floor((placed.total * 0.1) / step) * step : 0;
        const r = Math.random();
        const method = r < 0.62 ? "cash" : r < 0.95 ? "card" : "other";
        must(await admin.rpc("pay_order", { p_restaurant_id: restaurantId, p_order_id: placed.id, p_method: method, p_discount: discount }), "pay_order");
        must(
          await admin
            .from("orders")
            .update({ number: i + 1, status: "completed", created_at: created.toISOString(), paid_at: paid.toISOString(), completed_at: paid.toISOString(), business_date: day })
            .eq("id", placed.id),
          "backdate",
        );
        await admin.from("stock_movements").update({ created_at: paid.toISOString() }).eq("order_id", placed.id);
      }
      orders++;
    }
  }
  // A few live orders on today's board (one per column).
  for (const status of ["new", "preparing", "ready"] as const) {
    const placed = await placeOrder(restaurantId, staffId, products, String(randomInt(1, 19)));
    if (status !== "new") must(await admin.rpc("set_order_status", { p_restaurant_id: restaurantId, p_order_id: placed.id, p_status: status }), "set_order_status");
    orders++;
  }
  return orders;
}

async function seedPantry(d: DemoRestaurant, restaurantId: string, byName: Map<string, string>) {
  const rows = must(
    await admin
      .from("ingredients")
      .insert(d.pantry.map((p) => ({ restaurant_id: restaurantId, name_ar: p.name_ar, name_en: p.name_en, unit: p.unit, cost_per_unit: p.cost, stock_qty: p.stock, low_stock_threshold: p.low })))
      .select("id, name_en"),
    "ingredients",
  );
  const ingId = new Map(d.pantry.map((p) => [p.key, rows.find((r) => r.name_en === p.name_en)!.id]));
  const recipes = d.sections.flatMap((s) =>
    s.items
      .filter((it) => it.recipe?.length && byName.has(it.name_en))
      .flatMap((it) => it.recipe!.map(([key, quantity]) => ({ restaurant_id: restaurantId, product_id: byName.get(it.name_en)!, ingredient_id: ingId.get(key)!, quantity }))),
  );
  if (recipes.length) must(await admin.from("recipe_items").insert(recipes), "recipe_items");
  return ingId;
}

async function topUpStock(d: DemoRestaurant, restaurantId: string, ingId: Map<string, string>) {
  const current = must(await admin.from("ingredients").select("id, stock_qty, cost_per_unit").eq("restaurant_id", restaurantId), "stock");
  for (const p of d.pantry) {
    const row = current.find((c) => c.id === ingId.get(p.key));
    if (!row) continue;
    const stock = Number(row.stock_qty);
    if (p.keepLow) {
      if (stock > p.low * 0.7) {
        must(await admin.rpc("adjust_stock", { p_restaurant_id: restaurantId, p_ingredient_id: row.id, p_type: "adjustment", p_quantity: p.low * 0.6 - stock, p_note: "Weekly count" }), "adjust_stock");
      }
      continue;
    }
    if (stock < p.stock * 0.6) {
      const qty = Math.round((p.stock - stock) * 100) / 100;
      const unitCost = p.cost * rand(0.95, 1.08);
      const total = d.currency === "USD" ? Math.round(qty * unitCost * 100) / 100 : Math.round((qty * unitCost) / 250) * 250;
      must(await admin.rpc("record_purchase", { p_restaurant_id: restaurantId, p_ingredient_id: row.id, p_quantity: qty, p_total_cost: total, p_note: "Supplier delivery" }), "record_purchase");
    }
  }
}

async function seedExpenses(d: DemoRestaurant, restaurantId: string) {
  const today = localDay(0);
  const [y, m] = today.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const cur = today.slice(0, 7);
  const dayFor: Record<string, number> = { rent: 1, salaries: 28, utilities: 10, supplies: 6, marketing: 15, maintenance: 20, other: 12 };
  const rows = [prev, cur].flatMap((month) =>
    d.monthlyExpenses
      .map(([category, amount, note]) => ({
        restaurant_id: restaurantId,
        category,
        amount: d.currency === "USD" ? amount : Math.round((amount * rand(0.95, 1.05)) / 1000) * 1000,
        note,
        spent_on: `${month}-${String(dayFor[category] ?? 12).padStart(2, "0")}`,
      }))
      .filter((e) => e.spent_on <= today),
  );
  if (rows.length) must(await admin.from("expenses").insert(rows), "expenses");
}

async function seedOne(d: DemoRestaurant) {
  const email = `demo.${d.key}@example.com`;
  const password = `Demo-${randomBytes(6).toString("base64url")}`;
  const pin = String(randomInt(1000, 10000));

  const existing = await findUser(email);
  if (existing) await admin.auth.admin.deleteUser(existing.id); // cascades restaurant + menu
  await admin.from("restaurants").delete().eq("slug", d.slug);

  const { data: created, error: userErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: d.owner },
  });
  if (userErr || !created.user) throw userErr ?? new Error("createUser failed");

  const now = new Date().toISOString();
  const r = must(
    await admin
      .from("restaurants")
      .insert({
        owner_id: created.user.id,
        slug: d.slug,
        name_ar: d.name_ar,
        name_en: d.name_en,
        description_ar: d.description_ar,
        description_en: d.description_en,
        business_type: d.business_type,
        template: d.template,
        theme: d.accent ? { accent: d.accent } : {},
        default_locale: d.default_locale,
        locales: ["ar", "en"],
        currency: d.currency,
        phone: d.phone,
        whatsapp: d.whatsapp,
        whatsapp_ordering: Boolean(d.whatsapp),
        cashier_ordering: true,
        address: d.address,
        is_published: true,
        published_at: now,
        onboarding_step: 5,
        onboarding_completed_at: now,
      })
      .select("id")
      .single(),
    "restaurant insert",
  );

  const result = must(
    await admin.rpc("import_products", {
      p_restaurant_id: r.id,
      p_new_categories: d.sections.map((s, i) => ({ key: `s${i}`, name_ar: s.name_ar, name_en: s.name_en })),
      p_items: d.sections.flatMap((s, i) =>
        s.items.map((full) => {
          const it = { ...full };
          delete it.recipe; // pantry data, not a menu field
          return {
          ...it,
          category_key: `s${i}`,
          tags: it.tags ?? [],
          is_available: it.is_available ?? true,
          is_featured: it.is_featured ?? false,
          options: it.options ?? [],
          };
        }),
      ),
    }),
    "import_products",
  ) as { products: number };

  for (const s of d.sections.filter((x) => x.description_ar || x.description_en)) {
    await admin
      .from("categories")
      .update({ description_ar: s.description_ar ?? null, description_en: s.description_en ?? null })
      .eq("restaurant_id", r.id)
      .eq("name_en", s.name_en);
  }

  const staff = must(await admin.from("staff").insert({ restaurant_id: r.id, name: d.cashier, pin_hash: hashPin(pin) }).select("id").single(), "staff");
  const { byName, sellable } = await loadProducts(r.id);
  const ingId = await seedPantry(d, r.id, byName);
  const orders = await simulateHistory(d, r.id, staff.id, sellable);
  await topUpStock(d, r.id, ingId);
  await seedExpenses(d, r.id);

  console.log(`✓ ${d.name_en} — ${result.products} products, ${orders} orders, template ${d.template}`);
  return { d, email, password, pin, products: result.products, orders };
}

async function main() {
  for (const key of LEGACY_DEMO_KEYS) {
    const old = await findUser(`demo.${key}@example.com`);
    if (old) {
      await admin.auth.admin.deleteUser(old.id);
      console.log(`removed old demo account: ${key}`);
    }
  }

  const rows = await Promise.all(DEMO_RESTAURANTS.map(seedOne));

  const md = [
    "# Tastly demo accounts",
    "",
    `Generated ${new Date().toISOString()} by \`npm run db:seed-demo\`. Re-running the script resets these menus and **changes the passwords and PINs**.`,
    "",
    "> Local file, git-ignored. Demo data only — do not use these accounts for real restaurants.",
    "",
    `Owner login: ${site}/ar/login`,
    "",
    ...rows.flatMap((r) => [
      `## ${r.d.name_ar} / ${r.d.name_en}`,
      "",
      `- Template: **${r.d.template}** · ${r.products} products · ${r.orders} simulated orders`,
      `- Owner email: \`${r.email}\``,
      `- Owner password: \`${r.password}\``,
      `- Cashier screen: ${site}/ar/pos/${r.d.slug} — cashier **${r.d.cashier}**, PIN \`${r.pin}\``,
      `- Public menu (Arabic): ${site}/ar/m/${r.d.slug}`,
      `- Public menu (English): ${site}/en/m/${r.d.slug}`,
      "",
    ]),
  ].join("\n");
  writeFileSync("demo-accounts.local.md", md);
  console.log("\nCredentials written to demo-accounts.local.md");
}

main().catch((e) => {
  console.error("Seeding failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
