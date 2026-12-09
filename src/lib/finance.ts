import { z } from "zod";
import { addDays, type DateRange } from "./analytics";

/**
 * Profit & loss derivations from the `finance_report` aggregate (pure, unit tested).
 * Revenue = paid orders after discounts. Gross profit = revenue − cost of goods
 * (recipe ingredient cost at sale). Net profit = gross profit − operating expenses.
 */

export const financeReportSchema = z.object({
  revenue: z.coerce.number().default(0),
  gross_sales: z.coerce.number().default(0),
  discounts: z.coerce.number().default(0),
  cogs: z.coerce.number().default(0),
  orders: z.coerce.number().default(0),
  expenses: z.coerce.number().default(0),
  expenses_by_category: z.record(z.string(), z.coerce.number()).default({}),
  payment_methods: z.record(z.string(), z.coerce.number()).default({}),
  sources: z.record(z.string(), z.coerce.number()).default({}),
  cancelled: z.coerce.number().default(0),
  by_day: z.array(z.object({ day: z.string(), revenue: z.coerce.number(), cogs: z.coerce.number(), orders: z.coerce.number() })).default([]),
  products: z
    .array(
      z.object({
        product_id: z.string().nullable(),
        name_ar: z.string().nullable(),
        name_en: z.string().nullable(),
        quantity: z.coerce.number(),
        revenue: z.coerce.number(),
        cost: z.coerce.number(),
      }),
    )
    .default([]),
});
export type FinanceReport = z.infer<typeof financeReportSchema>;

export type FinanceSummary = {
  range: DateRange;
  revenue: number;
  grossSales: number;
  discounts: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  grossMargin: number | null;
  netMargin: number | null;
  orders: number;
  averageTicket: number | null;
  cancelled: number;
  expensesByCategory: { category: string; amount: number }[];
  paymentMethods: Record<string, number>;
  sources: Record<string, number>;
  series: { day: string; revenue: number; cogs: number; profit: number; orders: number }[];
  products: { id: string | null; name_ar: string | null; name_en: string | null; quantity: number; revenue: number; cost: number; profit: number; margin: number | null; costKnown: boolean }[];
};

const round = (n: number) => Math.round(n * 1000) / 1000;

export function summarizeFinance(range: DateRange, r: FinanceReport): FinanceSummary {
  const grossProfit = r.revenue - r.cogs;
  const netProfit = grossProfit - r.expenses;
  const byDay = new Map(r.by_day.map((d) => [d.day, d]));
  return {
    range,
    revenue: round(r.revenue),
    grossSales: round(r.gross_sales),
    discounts: round(r.discounts),
    cogs: round(r.cogs),
    grossProfit: round(grossProfit),
    expenses: round(r.expenses),
    netProfit: round(netProfit),
    grossMargin: r.revenue > 0 ? grossProfit / r.revenue : null,
    netMargin: r.revenue > 0 ? netProfit / r.revenue : null,
    orders: r.orders,
    averageTicket: r.orders > 0 ? round(r.revenue / r.orders) : null,
    cancelled: r.cancelled,
    expensesByCategory: Object.entries(r.expenses_by_category)
      .map(([category, amount]) => ({ category, amount: round(amount) }))
      .sort((a, b) => b.amount - a.amount),
    paymentMethods: r.payment_methods,
    sources: r.sources,
    series: Array.from({ length: range.days }, (_, i) => {
      const day = addDays(range.from, i);
      const d = byDay.get(day);
      const revenue = d?.revenue ?? 0;
      const cogs = d?.cogs ?? 0;
      return { day, revenue, cogs, profit: round(revenue - cogs), orders: d?.orders ?? 0 };
    }),
    products: r.products
      .map((p) => ({
        id: p.product_id,
        name_ar: p.name_ar,
        name_en: p.name_en,
        quantity: p.quantity,
        revenue: round(p.revenue),
        cost: round(p.cost),
        profit: round(p.revenue - p.cost),
        margin: p.revenue > 0 ? (p.revenue - p.cost) / p.revenue : null,
        costKnown: p.cost > 0,
      }))
      .sort((a, b) => b.profit - a.profit),
  };
}

/** Recipe cost for one dish and its margin at the menu price. */
export function dishCosting(price: number, recipe: { quantity: number; cost_per_unit: number }[]) {
  const cost = round(recipe.reduce((s, r) => s + r.quantity * r.cost_per_unit, 0));
  return {
    cost,
    profit: round(price - cost),
    margin: price > 0 ? (price - cost) / price : null,
    hasRecipe: recipe.length > 0,
  };
}

/** Converts between stock units of the same dimension (kg↔g, l↔ml). */
export function convertQuantity(qty: number, from: string, to: string): number | null {
  if (from === to) return qty;
  const factors: Record<string, [string, number]> = { kg: ["mass", 1000], g: ["mass", 1], l: ["vol", 1000], ml: ["vol", 1] };
  const a = factors[from];
  const b = factors[to];
  if (!a || !b || a[0] !== b[0]) return null;
  return (qty * a[1]) / b[1];
}
