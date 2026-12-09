import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createRestaurant, deleteUser, hasSupabase, testUser } from "./helpers";

/**
 * Cashier orders + accounting, verified against the real SQL functions:
 * server-side pricing, stock deduction via recipes, refunds, weighted-average cost,
 * the P&L aggregate, and tenant isolation of the new tables.
 */
describe.skipIf(!hasSupabase)("orders, stock & profit (Supabase)", () => {
  let a: Awaited<ReturnType<typeof testUser>>;
  let b: Awaited<ReturnType<typeof testUser>>;
  let ra: { id: string };
  let rb: { id: string };
  let kebab: string;
  let double: string;
  let tomato: string;
  let hidden: string;
  let lamb: string;
  let bread: string;

  const db = () => admin();
  const num = (v: unknown) => Number(v);

  beforeAll(async () => {
    a = await testUser("oa");
    b = await testUser("ob");
    ra = await createRestaurant(a.client, a.id, "oa");
    rb = await createRestaurant(b.client, b.id, "ob");
    const { data: pid, error } = await a.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: null,
      p_data: { name_en: "Kebab", price: 10000 },
      p_options: [
        { kind: "variant", name_en: "Double", price: 18000 },
        { kind: "addon", name_en: "Tomato", price: 500 },
      ],
    });
    if (error) throw error;
    kebab = pid!;
    const { data: opts } = await db().from("product_options").select("id, kind").eq("product_id", kebab);
    double = opts!.find((o) => o.kind === "variant")!.id;
    tomato = opts!.find((o) => o.kind === "addon")!.id;
    const { data: hid } = await a.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: null,
      p_data: { name_en: "Off menu", price: 1000, is_available: false },
      p_options: [],
    });
    hidden = hid!;

    // Pantry + recipe: 0.25 kg lamb @ 20,000/kg + 2 bread @ 250 = 5,500 per kebab.
    const { data: ings, error: ingErr } = await a.client
      .from("ingredients")
      .insert([
        { restaurant_id: ra.id, name_en: "Lamb", unit: "kg", stock_qty: 10, cost_per_unit: 20000 },
        { restaurant_id: ra.id, name_en: "Bread", unit: "piece", stock_qty: 100, cost_per_unit: 250 },
      ])
      .select("id, name_en");
    if (ingErr) throw ingErr;
    lamb = ings!.find((i) => i.name_en === "Lamb")!.id;
    bread = ings!.find((i) => i.name_en === "Bread")!.id;
    const { error: recErr } = await a.client.from("recipe_items").insert([
      { restaurant_id: ra.id, product_id: kebab, ingredient_id: lamb, quantity: 0.25 },
      { restaurant_id: ra.id, product_id: kebab, ingredient_id: bread, quantity: 2 },
    ]);
    if (recErr) throw recErr;
  });

  afterAll(async () => {
    if (a) await deleteUser(a.id);
    if (b) await deleteUser(b.id);
  });

  async function place(items: unknown, restaurantId = ra.id) {
    return db().rpc("place_order", { p_restaurant_id: restaurantId, p_source: "pos", p_items: items as never, p_table: "4", p_note: null, p_staff_id: null });
  }

  it("prices orders in the database from variants and add-ons", async () => {
    const { data, error } = await place([
      { product_id: kebab, variant_id: double, addon_ids: [tomato], quantity: 2 },
      { product_id: kebab, quantity: 1 },
    ]);
    expect(error).toBeNull();
    const o = data as { id: string; number: number; total: number };
    expect(num(o.total)).toBe((18000 + 500) * 2 + 10000);
    const { data: items } = await db().from("order_items").select("unit_price, quantity, line_total, unit_cost").eq("order_id", o.id).order("unit_price");
    expect(items!.map((i) => num(i.unit_price))).toEqual([10000, 18500]);
    expect(num(items![0].unit_cost)).toBe(5500);
  });

  it("numbers orders sequentially per day", async () => {
    const first = (await place([{ product_id: kebab, quantity: 1 }])).data as { number: number };
    const second = (await place([{ product_id: kebab, quantity: 1 }])).data as { number: number };
    expect(second.number).toBe(first.number + 1);
  });

  it("rejects unavailable dishes, foreign options and other restaurants' products", async () => {
    expect((await place([{ product_id: hidden, quantity: 1 }])).error?.message).toContain("product_unavailable");
    const { data: other } = await b.client.rpc("save_product", { p_restaurant_id: rb.id, p_product_id: null, p_data: { name_en: "B dish", price: 1 }, p_options: [] });
    expect((await place([{ product_id: other, quantity: 1 }])).error).not.toBeNull();
    expect((await place([{ product_id: kebab, variant_id: tomato, quantity: 1 }])).error?.message).toContain("invalid_option");
    expect((await place([{ product_id: kebab, quantity: 0 }])).error).not.toBeNull();
  });

  it("payment deducts stock by recipe, records cost of goods and refuses double payment", async () => {
    const o = (await place([{ product_id: kebab, quantity: 2 }])).data as { id: string };
    const before = await db().from("ingredients").select("id, stock_qty").in("id", [lamb, bread]);
    const { error } = await db().rpc("pay_order", { p_restaurant_id: ra.id, p_order_id: o.id, p_method: "cash", p_discount: 1000 });
    expect(error).toBeNull();
    const after = await db().from("ingredients").select("id, stock_qty").in("id", [lamb, bread]);
    const delta = (id: string) => num(before.data!.find((i) => i.id === id)!.stock_qty) - num(after.data!.find((i) => i.id === id)!.stock_qty);
    expect(delta(lamb)).toBeCloseTo(0.5);
    expect(delta(bread)).toBeCloseTo(4);
    const { data: paid } = await db().from("orders").select("payment_status, total, discount, cost_total").eq("id", o.id).single();
    expect(paid).toMatchObject({ payment_status: "paid" });
    expect(num(paid!.total)).toBe(19000);
    expect(num(paid!.cost_total)).toBe(11000);
    expect((await db().rpc("pay_order", { p_restaurant_id: ra.id, p_order_id: o.id, p_method: "cash", p_discount: 0 })).error?.message).toContain("order_not_payable");
  });

  it("rejects a discount larger than the order", async () => {
    const o = (await place([{ product_id: kebab, quantity: 1 }])).data as { id: string };
    const { error } = await db().rpc("pay_order", { p_restaurant_id: ra.id, p_order_id: o.id, p_method: "card", p_discount: 10001 });
    expect(error?.message).toContain("invalid_discount");
  });

  it("cancelling a paid order refunds it and returns ingredients to stock", async () => {
    const o = (await place([{ product_id: kebab, quantity: 1 }])).data as { id: string };
    await db().rpc("pay_order", { p_restaurant_id: ra.id, p_order_id: o.id, p_method: "cash", p_discount: 0 });
    const mid = num((await db().from("ingredients").select("stock_qty").eq("id", lamb).single()).data!.stock_qty);
    const { error } = await db().rpc("cancel_order", { p_restaurant_id: ra.id, p_order_id: o.id, p_reason: "test" });
    expect(error).toBeNull();
    const end = num((await db().from("ingredients").select("stock_qty").eq("id", lamb).single()).data!.stock_qty);
    expect(end - mid).toBeCloseTo(0.25);
    const { data: c } = await db().from("orders").select("status, payment_status").eq("id", o.id).single();
    expect(c).toEqual({ status: "cancelled", payment_status: "refunded" });
    expect((await db().rpc("set_order_status", { p_restaurant_id: ra.id, p_order_id: o.id, p_status: "ready" })).error?.message).toContain("order_closed");
  });

  it("purchases update stock with a weighted-average cost", async () => {
    const { data: ing } = await a.client.from("ingredients").insert({ restaurant_id: ra.id, name_en: "Rice", unit: "kg", stock_qty: 10, cost_per_unit: 2000 }).select("id").single();
    const { error } = await db().rpc("record_purchase", { p_restaurant_id: ra.id, p_ingredient_id: ing!.id, p_quantity: 10, p_total_cost: 30000, p_note: null });
    expect(error).toBeNull();
    const { data: after } = await db().from("ingredients").select("stock_qty, cost_per_unit").eq("id", ing!.id).single();
    expect(num(after!.stock_qty)).toBe(20);
    expect(num(after!.cost_per_unit)).toBe(2500);
  });

  it("owners cannot edit stock or cost directly (only through recorded movements)", async () => {
    await a.client.from("ingredients").update({ stock_qty: 9999, cost_per_unit: 1 }).eq("id", lamb);
    const { data } = await db().from("ingredients").select("stock_qty, cost_per_unit").eq("id", lamb).single();
    expect(num(data!.stock_qty)).not.toBe(9999);
    expect(num(data!.cost_per_unit)).toBe(20000);
  });

  it("finance_report aggregates sales, cost of goods and expenses for the owner only", async () => {
    await a.client.from("expenses").insert({ restaurant_id: ra.id, category: "rent", amount: 50000, spent_on: new Date().toISOString().slice(0, 10) });
    const from = new Date(Date.now() - 86_400_000).toISOString();
    const to = new Date(Date.now() + 86_400_000).toISOString();
    const { data, error } = await a.client.rpc("finance_report", { p_restaurant_id: ra.id, p_from: from, p_to: to });
    expect(error).toBeNull();
    const r = data as { revenue: number; cogs: number; expenses: number; orders: number };
    expect(num(r.revenue)).toBeGreaterThan(0);
    expect(num(r.cogs)).toBeGreaterThan(0);
    expect(num(r.expenses)).toBe(50000);
    const foreign = await b.client.rpc("finance_report", { p_restaurant_id: ra.id, p_from: from, p_to: to });
    expect(num((foreign.data as { revenue?: number } | null)?.revenue ?? 0)).toBe(0);
  });

  it("new tables are isolated per tenant and closed to anonymous users", async () => {
    for (const table of ["orders", "order_items", "ingredients", "recipe_items", "stock_movements", "expenses", "staff"] as const) {
      const { data: fromB } = await b.client.from(table).select("*").eq("restaurant_id", ra.id).limit(5);
      expect(fromB ?? []).toEqual([]);
      const { data: fromAnon } = await anon().from(table).select("*").limit(1);
      expect(fromAnon ?? []).toEqual([]);
    }
    // Owners can read orders but never write them directly.
    const write = await a.client.from("orders").insert({ restaurant_id: ra.id, number: 999, business_date: "2026-01-01", currency: "IQD" } as never).select("id");
    expect(write.data ?? []).toEqual([]);
  });

  it("order functions are not callable by signed-in users or guests", async () => {
    const asOwner = await a.client.rpc("place_order", { p_restaurant_id: ra.id, p_source: "pos", p_items: [{ product_id: kebab, quantity: 1 }] as never, p_table: null, p_note: null, p_staff_id: null });
    expect(asOwner.error).not.toBeNull();
    const asGuest = await anon().rpc("pay_order", { p_restaurant_id: ra.id, p_order_id: "00000000-0000-0000-0000-000000000000", p_method: "cash" });
    expect(asGuest.error).not.toBeNull();
  });
});
