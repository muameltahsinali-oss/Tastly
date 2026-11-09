/**
 * Seeds demo restaurants (one per template) into the configured Supabase project.
 *   npm run db:seed-demo
 * Idempotent: existing demo users are deleted (cascading their data) and recreated.
 * Credentials are written ONLY to demo-accounts.local.md (git-ignored), never printed.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { DEMO_RESTAURANTS } from "./demo-data";

config({ path: ".env.local", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required in .env.local");
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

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

async function main() {
  const rows: { name: string; template: string; email: string; password: string; ar: string; en: string; products: number }[] = [];

  for (const d of DEMO_RESTAURANTS) {
    const email = `demo.${d.key}@example.com`;
    const password = `Demo-${randomBytes(6).toString("base64url")}`;

    const existing = await findUser(email);
    if (existing) await admin.auth.admin.deleteUser(existing.id); // cascades restaurant + menu
    // A stale restaurant with the same slug (e.g. from another owner) would block the insert.
    await admin.from("restaurants").delete().eq("slug", d.slug);

    const { data: created, error: userErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: d.owner },
    });
    if (userErr || !created.user) throw userErr ?? new Error("createUser failed");

    const now = new Date().toISOString();
    const { data: r, error: rErr } = await admin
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
        address: d.address,
        is_published: true,
        published_at: now,
        onboarding_step: 5,
        onboarding_completed_at: now,
      })
      .select("id")
      .single();
    if (rErr || !r) throw rErr ?? new Error("restaurant insert failed");

    const { data: result, error: impErr } = await admin.rpc("import_products", {
      p_restaurant_id: r.id,
      p_new_categories: d.sections.map((s, i) => ({ key: `s${i}`, name_ar: s.name_ar, name_en: s.name_en })),
      p_items: d.sections.flatMap((s, i) =>
        s.items.map((it) => ({
          ...it,
          category_key: `s${i}`,
          tags: it.tags ?? [],
          is_available: it.is_available ?? true,
          is_featured: it.is_featured ?? false,
          options: it.options ?? [],
        })),
      ),
    });
    if (impErr) throw impErr;

    // Category descriptions (import_products only sets names).
    for (const s of d.sections.filter((x) => x.description_ar || x.description_en)) {
      await admin
        .from("categories")
        .update({ description_ar: s.description_ar ?? null, description_en: s.description_en ?? null })
        .eq("restaurant_id", r.id)
        .eq("name_en", s.name_en);
    }

    const products = (result as { products: number }).products;
    rows.push({
      name: `${d.name_ar} / ${d.name_en}`,
      template: d.template,
      email,
      password,
      ar: `${site}/ar/m/${d.slug}`,
      en: `${site}/en/m/${d.slug}`,
      products,
    });
    console.log(`✓ ${d.name_en} — ${products} products, template ${d.template}`);
  }

  const md = [
    "# Tastly demo accounts",
    "",
    `Generated ${new Date().toISOString()} by \`npm run db:seed-demo\`. Re-running the script resets these menus and **changes the passwords**.`,
    "",
    "> Local file, git-ignored. Demo data only — do not use these accounts for real restaurants.",
    "",
    `Login: ${site}/ar/login`,
    "",
    ...rows.flatMap((r) => [
      `## ${r.name}`,
      "",
      `- Template: **${r.template}** · ${r.products} products`,
      `- Email: \`${r.email}\``,
      `- Password: \`${r.password}\``,
      `- Public menu (Arabic): ${r.ar}`,
      `- Public menu (English): ${r.en}`,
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
