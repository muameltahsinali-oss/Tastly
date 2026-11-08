import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createRestaurant, deleteUser, hasSupabase, testUser } from "./helpers";

/**
 * Journey F (tenant isolation) + menu engine integration, verified against the real
 * database policies and SQL functions.
 */
describe.skipIf(!hasSupabase)("multi-tenancy & menu engine (Supabase)", () => {
  let a: Awaited<ReturnType<typeof testUser>>;
  let b: Awaited<ReturnType<typeof testUser>>;
  let ra: { id: string; slug: string };
  let rb: { id: string; slug: string };
  let catA: string;
  let productA: string;

  beforeAll(async () => {
    a = await testUser("a");
    b = await testUser("b");
    ra = await createRestaurant(a.client, a.id, "a");
    rb = await createRestaurant(b.client, b.id, "b");
    const { data: cat } = await a.client.from("categories").insert({ restaurant_id: ra.id, name_en: "Burgers" }).select("id").single();
    catA = cat!.id;
    const { data: pid, error } = await a.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: null,
      p_data: { name_en: "Classic Burger", price: 7500, category_id: catA, tags: ["beef"] },
      p_options: [{ kind: "variant", name_en: "Double", price: 11000 }],
    });
    if (error) throw error;
    productA = pid!;
  });

  afterAll(async () => {
    if (a) await deleteUser(a.id);
    if (b) await deleteUser(b.id);
  });

  it("owners see only their own restaurant", async () => {
    const { data } = await b.client.from("restaurants").select("id");
    expect(data?.map((r) => r.id)).toEqual([rb.id]);
  });

  it("anonymous users cannot read any tenant table directly", async () => {
    const c = anon();
    for (const table of ["restaurants", "categories", "products", "product_options", "analytics_events", "ai_usage"] as const) {
      const { data } = await c.from(table).select("*").limit(1);
      expect(data ?? []).toEqual([]);
    }
  });

  it("B cannot read, update or delete A's products", async () => {
    const read = await b.client.from("products").select("id").eq("id", productA);
    expect(read.data).toEqual([]);
    const upd = await b.client.from("products").update({ price: 1 }).eq("id", productA).select("id");
    expect(upd.data ?? []).toEqual([]);
    const del = await b.client.from("products").delete().eq("id", productA).select("id");
    expect(del.data ?? []).toEqual([]);
    const { data: still } = await admin().from("products").select("price").eq("id", productA).single();
    expect(Number(still!.price)).toBe(7500);
  });

  it("B cannot insert rows into A's restaurant or attach to A's category", async () => {
    const ins = await b.client.from("products").insert({ restaurant_id: ra.id, name_en: "Injected", price: 1 });
    expect(ins.error).not.toBeNull();
    const cross = await b.client.from("products").insert({ restaurant_id: rb.id, category_id: catA, name_en: "Cross", price: 1 });
    expect(cross.error).not.toBeNull(); // composite FK: category must belong to the same restaurant
  });

  it("B cannot use A's restaurant id in RPCs", async () => {
    const save = await b.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: null,
      p_data: { name_en: "Evil", price: 1 },
      p_options: [],
    });
    expect(save.error).not.toBeNull();
    const imp = await b.client.rpc("import_products", { p_restaurant_id: ra.id, p_new_categories: [], p_items: [{ name_en: "x", price: 1 }] });
    expect(imp.error).not.toBeNull();
    const del = await b.client.rpc("delete_category", { p_restaurant_id: ra.id, p_category_id: catA, p_delete_products: true });
    expect(del.error).not.toBeNull();
    const rep = await b.client.rpc("analytics_report", { p_restaurant_id: ra.id, p_from: "2000-01-01", p_to: "2100-01-01" });
    expect((rep.data as { totals: object } | null)?.totals ?? {}).toEqual({});
  });

  it("owners cannot upgrade their own plan or change ownership", async () => {
    await a.client.from("restaurants").update({ plan: "business", owner_id: b.id }).eq("id", ra.id);
    const { data } = await admin().from("restaurants").select("plan, owner_id").eq("id", ra.id).single();
    expect(data).toEqual({ plan: "free", owner_id: a.id });
  });

  it("storage uploads are restricted to the owner's folder", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da6364f8cf00000301010018dd8db40000000049454e44ae426082", "hex");
    const own = await a.client.storage.from("menu-media").upload(`${ra.id}/product/test.png`, png, { contentType: "image/png" });
    expect(own.error).toBeNull();
    const foreign = await b.client.storage.from("menu-media").upload(`${ra.id}/product/evil.png`, png, { contentType: "image/png" });
    expect(foreign.error).not.toBeNull();
    await admin().storage.from("menu-media").remove([`${ra.id}/product/test.png`]);
  });

  it("save_product stores options atomically and replaces them on update", async () => {
    const { data: opts } = await a.client.from("product_options").select("name_en, price").eq("product_id", productA);
    expect(opts).toEqual([{ name_en: "Double", price: 11000 }]);
    await a.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: productA,
      p_data: { name_en: "Classic Burger", price: 8000, category_id: catA, tags: [] },
      p_options: [],
    });
    const { count } = await a.client.from("product_options").select("id", { count: "exact", head: true }).eq("product_id", productA);
    expect(count).toBe(0);
  });

  it("import_products creates categories and products in one transaction", async () => {
    const { data, error } = await a.client.rpc("import_products", {
      p_restaurant_id: ra.id,
      p_new_categories: [{ key: "k1", name_ar: "المشروبات" }],
      p_items: [
        { name_ar: "شاي", price: 750, category_key: "k1" },
        { name_en: "Cola", price: 1000, category_key: "k1" },
      ],
    });
    expect(error).toBeNull();
    expect(data).toEqual({ categories: 1, products: 2 });
    // A bad row rolls back the whole import
    const bad = await a.client.rpc("import_products", {
      p_restaurant_id: ra.id,
      p_new_categories: [{ key: "k1", name_en: "Rollback" }],
      p_items: [{ name_en: "ok", price: 1, category_key: "k1" }, { name_en: "neg", price: -5 }],
    });
    expect(bad.error).not.toBeNull();
    const { data: rolled } = await a.client.from("categories").select("id").eq("name_en", "Rollback");
    expect(rolled).toEqual([]);
  });

  it("deleting a category keeps its products when requested", async () => {
    const { data: cat } = await a.client.from("categories").insert({ restaurant_id: ra.id, name_en: "Temp" }).select("id").single();
    const { data: pid } = await a.client.rpc("save_product", {
      p_restaurant_id: ra.id,
      p_product_id: null,
      p_data: { name_en: "Survivor", price: 100, category_id: cat!.id },
      p_options: [],
    });
    await a.client.rpc("delete_category", { p_restaurant_id: ra.id, p_category_id: cat!.id, p_delete_products: false });
    const { data } = await a.client.from("products").select("category_id").eq("id", pid!).single();
    expect(data).toEqual({ category_id: null });
  });

  it("analytics_report aggregates only real inserted events", async () => {
    const v = crypto.randomUUID();
    const s = crypto.randomUUID();
    const rows = [
      { restaurant_id: ra.id, type: "menu_view" as const, visitor_id: v, session_id: s, source: "qr" as const },
      { restaurant_id: ra.id, type: "product_view" as const, product_id: productA, visitor_id: v, session_id: s, source: "qr" as const },
      { restaurant_id: ra.id, type: "search" as const, query: "Burger", visitor_id: v, session_id: s, source: "qr" as const },
      { restaurant_id: rb.id, type: "menu_view" as const, visitor_id: v, session_id: s, source: "direct" as const },
    ];
    const { error } = await admin().from("analytics_events").insert(rows);
    expect(error).toBeNull();
    const { data } = await a.client.rpc("analytics_report", {
      p_restaurant_id: ra.id,
      p_from: new Date(Date.now() - 3600_000).toISOString(),
      p_to: new Date(Date.now() + 3600_000).toISOString(),
    });
    const r = data as { totals: Record<string, number>; unique_visitors: number; engaged_sessions: number; sources: Record<string, number>; searches: { query: string }[]; products: { id: string; views: number }[] };
    expect(r.totals).toEqual({ menu_view: 1, product_view: 1, search: 1 });
    expect(r.unique_visitors).toBe(1);
    expect(r.engaged_sessions).toBe(1);
    expect(r.sources).toEqual({ qr: 1 });
    expect(r.searches[0].query).toBe("burger");
    expect(r.products).toEqual([{ id: productA, views: 1, viewers: 1 }]);
  });

  it("clients cannot write analytics or rate-limit rows directly", async () => {
    const ins = await a.client.from("analytics_events").insert({ restaurant_id: ra.id, type: "menu_view", visitor_id: crypto.randomUUID(), session_id: crypto.randomUUID() });
    expect(ins.error).not.toBeNull();
    const rl = await a.client.rpc("rate_limit_hit", { p_key: "x", p_window_seconds: 60, p_max: 1 });
    expect(rl.error).not.toBeNull();
  });
});

describe.skipIf(hasSupabase)("multi-tenancy & menu engine (Supabase)", () => {
  it.skip("SKIPPED: Supabase credentials not configured (.env.local / .env.test)", () => {});
});
