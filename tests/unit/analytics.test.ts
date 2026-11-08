import { describe, expect, it } from "vitest";
import {
  addDays,
  buildDashboard,
  insightSnapshot,
  previousRange,
  rangeToInstants,
  reportSchema,
  resolveRange,
  startOfLocalDay,
} from "@/lib/analytics";
import { isGrounded, snapshotNumbers, verifyReport } from "@/lib/ai/insights";

const TZ = "Asia/Baghdad"; // UTC+3, no DST

describe("date ranges", () => {
  const now = new Date("2026-11-08T22:30:00Z"); // 01:30 on Nov 9 in Baghdad
  it("uses the restaurant's local day", () => {
    expect(resolveRange({ range: "today" }, now, TZ, 30)).toMatchObject({ from: "2026-11-09", to: "2026-11-09", days: 1 });
  });
  it("computes 7 and 30 day windows inclusive of today", () => {
    expect(resolveRange({ range: "d7" }, now, TZ, 30)).toMatchObject({ from: "2026-11-03", to: "2026-11-09", days: 7 });
    expect(resolveRange({ range: "d30" }, now, TZ, 30).from).toBe("2026-10-11");
  });
  it("clamps custom ranges to plan retention and the future", () => {
    const r = resolveRange({ range: "custom", from: "2020-01-01", to: "2030-01-01" }, now, TZ, 30);
    expect(r.to).toBe("2026-11-09");
    expect(r.days).toBe(30);
  });
  it("rejects malformed custom dates by falling back to 7 days", () => {
    expect(resolveRange({ range: "custom", from: "x", to: "y" }, now, TZ, 30).key).toBe("d7");
  });
  it("converts local midnight to the right UTC instant", () => {
    expect(startOfLocalDay("2026-11-09", TZ).toISOString()).toBe("2026-11-08T21:00:00.000Z");
    const r = resolveRange({ range: "today" }, now, TZ, 30);
    expect(rangeToInstants(r, TZ)).toEqual({ from: "2026-11-08T21:00:00.000Z", to: "2026-11-09T21:00:00.000Z" });
  });
  it("previous range has the same length immediately before", () => {
    const r = resolveRange({ range: "d7" }, now, TZ, 30);
    expect(previousRange(r)).toMatchObject({ from: "2026-10-27", to: "2026-11-02", days: 7 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

const products = [
  { id: "p1", name: "Chicken Burger", category_id: "c1", is_available: true, has_image: true, has_description: true },
  { id: "p2", name: "Classic Burger", category_id: "c1", is_available: true, has_image: false, has_description: false },
  { id: "p3", name: "Fries", category_id: "c2", is_available: true, has_image: false, has_description: false },
  { id: "p4", name: "Old item", category_id: "c2", is_available: false, has_image: false, has_description: false },
];
const categories = [
  { id: "c1", name: "Burgers" },
  { id: "c2", name: "Sides" },
];
const range = { key: "d7" as const, from: "2026-11-03", to: "2026-11-09", days: 7 };

function report(overrides: Partial<ReturnType<typeof reportSchema.parse>>) {
  return reportSchema.parse({
    totals: { menu_view: 40, product_view: 20 },
    unique_visitors: 25,
    sessions: 30,
    engaged_sessions: 12,
    by_day: [{ day: "2026-11-05", menu_views: 40, product_views: 20, visitors: 25 }],
    products: [
      { id: "p1", views: 14, viewers: 10 },
      { id: "p2", views: 6, viewers: 5 },
    ],
    categories: [{ id: "c1", views: 5 }],
    sources: { qr: 30, direct: 10 },
    ...overrides,
  });
}

describe("buildDashboard", () => {
  it("derives KPIs exactly from the aggregate", () => {
    const d = buildDashboard({ range, current: report({}), previous: report({ totals: { menu_view: 20, product_view: 10 } }), products, categories });
    expect(d.kpis.menuViews.current).toBe(40);
    expect(d.kpis.menuViews.change).toBeCloseTo(1); // +100%
    expect(d.kpis.engagementRate.current).toBeCloseTo(0.4);
    expect(d.kpis.qrShare).toBeCloseTo(0.75);
  });
  it("does not compare when either period is below the minimum", () => {
    const d = buildDashboard({ range, current: report({}), previous: report({ totals: { menu_view: 5 } }), products, categories });
    expect(d.comparable).toBe(false);
    expect(d.kpis.menuViews.change).toBeNull();
  });
  it("zero-fills missing days", () => {
    const d = buildDashboard({ range, current: report({}), previous: null, products, categories });
    expect(d.series).toHaveLength(7);
    expect(d.series.map((s) => s.menu_views)).toEqual([0, 0, 40, 0, 0, 0, 0]);
  });
  it("ranks products and includes zero-view available items among the least viewed", () => {
    const d = buildDashboard({ range, current: report({}), previous: null, products, categories });
    expect(d.topProducts.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(d.topProducts[0].share).toBeCloseTo(0.7);
    expect(d.leastProducts[0]).toMatchObject({ id: "p3", views: 0 });
    expect(d.leastProducts.some((p) => p.id === "p4")).toBe(false); // unavailable excluded
  });
  it("aggregates category product views", () => {
    const d = buildDashboard({ range, current: report({}), previous: null, products, categories });
    expect(d.categories[0]).toMatchObject({ id: "c1", productViews: 20, views: 5, products: 2 });
  });
  it("handles an empty report", () => {
    const d = buildDashboard({ range, current: reportSchema.parse({}), previous: null, products, categories });
    expect(d.kpis.menuViews.current).toBe(0);
    expect(d.kpis.engagementRate.current).toBeNull();
    expect(d.kpis.qrShare).toBeNull();
  });
});

describe("insight grounding", () => {
  const d = buildDashboard({ range, current: report({}), previous: null, products, categories });
  const snap = insightSnapshot(d, "IQD");

  it("snapshot never claims revenue data", () => {
    expect(snap.revenue_data_available).toBe(false);
    expect(snap.previous_period).toBeNull();
  });
  it("accepts statements whose numbers exist in the data", () => {
    const known = snapshotNumbers(snap);
    expect(isGrounded("Chicken Burger received 14 views, 70% of product views.", known)).toBe(true);
    expect(isGrounded("Your menu had 40 views from 25 visitors.", known)).toBe(true);
  });
  it("rejects invented metrics", () => {
    const known = snapshotNumbers(snap);
    expect(isGrounded("Chicken Burger gets 35% more views than other products.", known)).toBe(false);
    expect(isGrounded("Sales grew to 1,250,000 IQD.", known)).toBe(false);
  });
  it("verifyReport drops ungrounded points and comparisons without data", () => {
    const { report: r, removed } = verifyReport(
      {
        summary: "40 menu views this week.",
        key_findings: [
          { text: "Chicken Burger has 14 views.", kind: "fact", evidence: "top_products[0].views" },
          { text: "Traffic grew 35% compared to last week.", kind: "fact", evidence: "" },
        ],
        opportunities: [],
        warnings: [],
        actions: [{ title: "Add photos", detail: "Fries has 0 views and no image.", evidence: "" }],
        comparison: "Up 35%",
      },
      snap,
      false,
    );
    expect(r.key_findings).toHaveLength(1);
    expect(r.actions).toHaveLength(1);
    expect(r.comparison).toBeNull();
    expect(removed).toBe(1);
  });
});
