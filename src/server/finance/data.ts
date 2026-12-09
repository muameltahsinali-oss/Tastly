import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { planLimits } from "@/lib/plans";
import { rangeToInstants, resolveRange } from "@/lib/analytics";
import { dishCosting, financeReportSchema, summarizeFinance, type FinanceSummary } from "@/lib/finance";
import type { ExpenseRow, IngredientRow, OrderItemRow, OrderRow, RestaurantRow, StaffRow, StockMovementRow } from "@/lib/supabase/database.types";

const num = (v: unknown) => Number(v ?? 0);

export async function getFinanceSummary(
  restaurant: RestaurantRow,
  input: { range?: string | null; from?: string | null; to?: string | null },
): Promise<FinanceSummary> {
  const tz = serverEnv().ANALYTICS_TIMEZONE;
  const range = resolveRange({ range: input.range ?? "d30", from: input.from, to: input.to }, new Date(), tz, planLimits(restaurant.plan).analyticsDays);
  const { from, to } = rangeToInstants(range, tz);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("finance_report", { p_restaurant_id: restaurant.id, p_from: from, p_to: to, p_tz: tz });
  if (error) throw new Error(`finance_report failed: ${error.message}`);
  return summarizeFinance(range, financeReportSchema.parse(data ?? {}));
}

export type IngredientWithUsage = IngredientRow & { usedIn: number; value: number; low: boolean };

export async function getIngredients(restaurantId: string): Promise<IngredientWithUsage[]> {
  const supabase = await createSupabaseServerClient();
  const [ings, recipes] = await Promise.all([
    supabase.from("ingredients").select("*").eq("restaurant_id", restaurantId).order("name_ar"),
    supabase.from("recipe_items").select("ingredient_id").eq("restaurant_id", restaurantId),
  ]);
  const usage = new Map<string, number>();
  for (const r of recipes.data ?? []) usage.set(r.ingredient_id, (usage.get(r.ingredient_id) ?? 0) + 1);
  return (ings.data ?? []).map((i) => {
    const stock = num(i.stock_qty);
    const cost = num(i.cost_per_unit);
    const threshold = num(i.low_stock_threshold);
    return {
      ...i,
      stock_qty: stock,
      cost_per_unit: cost,
      low_stock_threshold: threshold,
      usedIn: usage.get(i.id) ?? 0,
      value: Math.round(stock * cost * 1000) / 1000,
      low: i.is_active && threshold > 0 && stock <= threshold,
    };
  });
}

export async function getStockMovements(restaurantId: string, limit = 60): Promise<StockMovementRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("stock_movements")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((m) => ({ ...m, quantity: num(m.quantity), unit_cost: num(m.unit_cost), total_cost: num(m.total_cost) }));
}

export type CostingRow = {
  id: string;
  name_ar: string | null;
  name_en: string | null;
  category_id: string | null;
  price: number;
  recipe: { ingredient_id: string; quantity: number; cost_per_unit: number; unit: string; name_ar: string | null; name_en: string | null }[];
  cost: number;
  profit: number;
  margin: number | null;
  hasRecipe: boolean;
};

export async function getCosting(restaurantId: string): Promise<CostingRow[]> {
  const supabase = await createSupabaseServerClient();
  const [prods, recipes, ings] = await Promise.all([
    supabase.from("products").select("id, name_ar, name_en, category_id, price").eq("restaurant_id", restaurantId).order("position"),
    supabase.from("recipe_items").select("product_id, ingredient_id, quantity").eq("restaurant_id", restaurantId),
    supabase.from("ingredients").select("id, name_ar, name_en, unit, cost_per_unit").eq("restaurant_id", restaurantId),
  ]);
  const ingById = new Map((ings.data ?? []).map((i) => [i.id, i]));
  const byProduct = new Map<string, CostingRow["recipe"]>();
  for (const r of recipes.data ?? []) {
    const ing = ingById.get(r.ingredient_id);
    if (!ing) continue;
    const list = byProduct.get(r.product_id) ?? [];
    list.push({ ingredient_id: r.ingredient_id, quantity: num(r.quantity), cost_per_unit: num(ing.cost_per_unit), unit: ing.unit, name_ar: ing.name_ar, name_en: ing.name_en });
    byProduct.set(r.product_id, list);
  }
  return (prods.data ?? []).map((p) => {
    const recipe = byProduct.get(p.id) ?? [];
    const price = num(p.price);
    return { id: p.id, name_ar: p.name_ar, name_en: p.name_en, category_id: p.category_id, price, recipe, ...dishCosting(price, recipe) };
  });
}

export async function getExpenses(restaurantId: string, month: string): Promise<ExpenseRow[]> {
  const supabase = await createSupabaseServerClient();
  const start = `${month}-01`;
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  const end = d.toISOString().slice(0, 10);
  const { data } = await supabase
    .from("expenses")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .gte("spent_on", start)
    .lt("spent_on", end)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });
  return (data ?? []).map((e) => ({ ...e, amount: num(e.amount) }));
}

export type OrderHistoryRow = OrderRow & { items: OrderItemRow[]; staffName: string | null };

export async function getOrderHistory(restaurantId: string, page = 0, pageSize = 30): Promise<{ orders: OrderHistoryRow[]; total: number }> {
  const supabase = await createSupabaseServerClient();
  const [orders, staff] = await Promise.all([
    supabase
      .from("orders")
      .select("*, order_items(*)", { count: "exact" })
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1),
    supabase.from("staff").select("id, name").eq("restaurant_id", restaurantId),
  ]);
  const names = new Map((staff.data ?? []).map((s) => [s.id, s.name]));
  return {
    total: orders.count ?? 0,
    orders: (orders.data ?? []).map((o) => {
      const { order_items, ...rest } = o as unknown as OrderRow & { order_items: OrderItemRow[] };
      return {
        ...rest,
        subtotal: num(rest.subtotal),
        discount: num(rest.discount),
        total: num(rest.total),
        cost_total: num(rest.cost_total),
        items: (order_items ?? []).map((i) => ({ ...i, unit_price: num(i.unit_price), line_total: num(i.line_total), unit_cost: num(i.unit_cost) })),
        staffName: rest.created_by_staff ? (names.get(rest.created_by_staff) ?? null) : null,
      };
    }),
  };
}

export async function getStaff(restaurantId: string): Promise<Omit<StaffRow, "pin_hash">[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("staff")
    .select("id, restaurant_id, name, role, is_active, failed_attempts, locked_until, last_login_at, created_at")
    .eq("restaurant_id", restaurantId)
    .order("created_at");
  return (data ?? []) as Omit<StaffRow, "pin_hash">[];
}
