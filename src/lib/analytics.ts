import { z } from "zod";

/**
 * Analytics derivations. Input is the aggregate returned by the `analytics_report`
 * SQL function (computed from real events). Everything here is deterministic and
 * unit tested; the AI analyst only ever sees the output of these functions.
 */

export const MIN_VIEWS_FOR_COMPARISON = 20;
export const MIN_VIEWS_FOR_INSIGHTS = 15;

export const reportSchema = z.object({
  totals: z.record(z.string(), z.number()).default({}),
  unique_visitors: z.number().default(0),
  sessions: z.number().default(0),
  engaged_sessions: z.number().default(0),
  by_day: z
    .array(z.object({ day: z.string(), menu_views: z.number(), product_views: z.number(), visitors: z.number() }))
    .default([]),
  products: z.array(z.object({ id: z.string(), views: z.number(), viewers: z.number() })).default([]),
  whatsapp_orders_by_product: z.array(z.object({ id: z.string(), count: z.number() })).default([]),
  categories: z.array(z.object({ id: z.string(), views: z.number() })).default([]),
  searches: z.array(z.object({ query: z.string(), count: z.number() })).default([]),
  sources: z.record(z.string(), z.number()).default({}),
  locales: z.record(z.string(), z.number()).default({}),
  devices: z.record(z.string(), z.number()).default({}),
});
export type RawReport = z.infer<typeof reportSchema>;

export type RangeKey = "today" | "d7" | "d30" | "custom";
export type DateRange = { key: RangeKey; from: string; to: string; days: number }; // YYYY-MM-DD inclusive, in tz

/* ----------------------------------------------------------- time helpers */

export function tzOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(date);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

export function localDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** UTC instant for local midnight of a YYYY-MM-DD date in the given time zone. */
export function startOfLocalDay(day: string, timeZone: string): Date {
  const guess = new Date(`${day}T00:00:00Z`);
  return new Date(guess.getTime() - tzOffsetMinutes(guess, timeZone) * 60_000);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function resolveRange(
  input: { range?: string | null; from?: string | null; to?: string | null },
  now: Date,
  timeZone: string,
  maxDays: number,
): DateRange {
  const today = localDate(now, timeZone);
  if (input.range === "custom" && input.from && input.to && DAY.test(input.from) && DAY.test(input.to)) {
    let from = input.from <= input.to ? input.from : input.to;
    let to = input.from <= input.to ? input.to : input.from;
    if (to > today) to = today;
    const earliest = addDays(today, -(maxDays - 1));
    if (from < earliest) from = earliest;
    if (from > to) from = to;
    return { key: "custom", from, to, days: daysBetween(from, to) };
  }
  if (input.range === "today") return { key: "today", from: today, to: today, days: 1 };
  const days = input.range === "d30" ? 30 : 7;
  return { key: days === 30 ? "d30" : "d7", from: addDays(today, -(days - 1)), to: today, days };
}

export function previousRange(r: DateRange): DateRange {
  const to = addDays(r.from, -1);
  return { key: "custom", from: addDays(to, -(r.days - 1)), to, days: r.days };
}

export function rangeToInstants(r: DateRange, timeZone: string) {
  return { from: startOfLocalDay(r.from, timeZone).toISOString(), to: startOfLocalDay(addDays(r.to, 1), timeZone).toISOString() };
}

/* ------------------------------------------------------------- derivation */

export type Delta = { current: number; previous: number; change: number | null }; // change = ratio, null when not comparable

function delta(current: number, previous: number | null, comparable: boolean): Delta {
  if (!comparable || previous === null) return { current, previous: previous ?? 0, change: null };
  if (previous === 0) return { current, previous, change: null };
  return { current, previous, change: (current - previous) / previous };
}

export type NamedEntity = { id: string; name: string };
export type ProductRef = NamedEntity & { category_id: string | null; is_available: boolean; has_image: boolean; has_description: boolean };

export type Dashboard = {
  range: DateRange;
  comparable: boolean;
  kpis: {
    menuViews: Delta;
    visitors: Delta;
    productViews: Delta;
    engagementRate: { current: number | null; previous: number | null };
    qrShare: number | null;
    whatsappOrders: number;
  };
  series: { day: string; menu_views: number; product_views: number; visitors: number }[];
  topProducts: (ProductRef & { views: number; viewers: number; share: number })[];
  leastProducts: (ProductRef & { views: number })[];
  categories: (NamedEntity & { views: number; productViews: number; products: number })[];
  searches: { query: string; count: number }[];
  sources: Record<string, number>;
  locales: Record<string, number>;
  devices: Record<string, number>;
};

export function buildDashboard(params: {
  range: DateRange;
  current: RawReport;
  previous: RawReport | null;
  products: ProductRef[];
  categories: NamedEntity[];
}): Dashboard {
  const { range, current, previous, products, categories } = params;
  const views = current.totals.menu_view ?? 0;
  const prevViews = previous?.totals.menu_view ?? 0;
  const comparable = Boolean(previous) && views >= MIN_VIEWS_FOR_COMPARISON && prevViews >= MIN_VIEWS_FOR_COMPARISON;

  const byDay = new Map(current.by_day.map((d) => [d.day, d]));
  const series = Array.from({ length: range.days }, (_, i) => {
    const day = addDays(range.from, i);
    const d = byDay.get(day);
    return { day, menu_views: d?.menu_views ?? 0, product_views: d?.product_views ?? 0, visitors: d?.visitors ?? 0 };
  });

  const productViews = new Map(current.products.map((p) => [p.id, p]));
  const totalProductViews = current.totals.product_view ?? 0;
  const known = products.filter((p) => productViews.has(p.id));
  const topProducts = known
    .map((p) => ({
      ...p,
      views: productViews.get(p.id)!.views,
      viewers: productViews.get(p.id)!.viewers,
      share: totalProductViews ? productViews.get(p.id)!.views / totalProductViews : 0,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);
  const leastProducts = products
    .filter((p) => p.is_available)
    .map((p) => ({ ...p, views: productViews.get(p.id)?.views ?? 0 }))
    .sort((a, b) => a.views - b.views || a.name.localeCompare(b.name))
    .slice(0, 5);

  const catViews = new Map(current.categories.map((c) => [c.id, c.views]));
  const categoryStats = categories
    .map((c) => {
      const inCat = products.filter((p) => p.category_id === c.id);
      return {
        ...c,
        views: catViews.get(c.id) ?? 0,
        productViews: inCat.reduce((s, p) => s + (productViews.get(p.id)?.views ?? 0), 0),
        products: inCat.length,
      };
    })
    .sort((a, b) => b.productViews + b.views - (a.productViews + a.views));

  const sessions = current.sessions;
  const prevSessions = previous?.sessions ?? 0;
  return {
    range,
    comparable,
    kpis: {
      menuViews: delta(views, previous ? prevViews : null, comparable),
      visitors: delta(current.unique_visitors, previous?.unique_visitors ?? null, comparable),
      productViews: delta(totalProductViews, previous?.totals.product_view ?? null, comparable),
      engagementRate: {
        current: sessions ? current.engaged_sessions / sessions : null,
        previous: comparable && prevSessions ? (previous!.engaged_sessions ?? 0) / prevSessions : null,
      },
      qrShare: views ? (current.sources.qr ?? 0) / views : null,
      whatsappOrders: current.totals.whatsapp_order ?? 0,
    },
    series,
    topProducts,
    leastProducts,
    categories: categoryStats,
    searches: current.searches.slice(0, 10),
    sources: current.sources,
    locales: current.locales,
    devices: current.devices,
  };
}

/**
 * Compact, factual snapshot handed to the AI analyst. Contains only aggregates —
 * no visitor ids, no timestamps finer than a day.
 */
export function insightSnapshot(d: Dashboard, currency: string) {
  const pct = (x: number | null) => (x === null ? null : Math.round(x * 1000) / 10);
  return {
    period: { from: d.range.from, to: d.range.to, days: d.range.days },
    comparison_available: d.comparable,
    currency,
    revenue_data_available: false,
    totals: {
      menu_views: d.kpis.menuViews.current,
      unique_visitors: d.kpis.visitors.current,
      product_views: d.kpis.productViews.current,
      engagement_rate_pct: pct(d.kpis.engagementRate.current),
      qr_share_pct: pct(d.kpis.qrShare),
      whatsapp_order_intents: d.kpis.whatsappOrders,
    },
    previous_period: d.comparable
      ? {
          menu_views: d.kpis.menuViews.previous,
          unique_visitors: d.kpis.visitors.previous,
          product_views: d.kpis.productViews.previous,
          engagement_rate_pct: pct(d.kpis.engagementRate.previous),
        }
      : null,
    daily_menu_views: d.series.map((s) => [s.day, s.menu_views]),
    top_products: d.topProducts.map((p) => ({
      name: p.name,
      views: p.views,
      share_of_product_views_pct: pct(p.share),
      has_image: p.has_image,
      has_description: p.has_description,
    })),
    least_viewed_available_products: d.leastProducts.map((p) => ({
      name: p.name,
      views: p.views,
      has_image: p.has_image,
      has_description: p.has_description,
    })),
    categories: d.categories.map((c) => ({ name: c.name, category_taps: c.views, product_views: c.productViews, products: c.products })),
    top_searches: d.searches,
    sources: d.sources,
    languages: d.locales,
    devices: d.devices,
  };
}
