import { describe, expect, it } from "vitest";
import { convertQuantity, dishCosting, financeReportSchema, summarizeFinance } from "@/lib/finance";
import { hashPin, PIN_PATTERN, signPosSession, verifyPin, verifyPosSession } from "@/lib/pos-crypto";
import { fontStack } from "@/lib/fonts";
import { formatDate } from "@/i18n/format";

describe("cashier PINs", () => {
  it("hashes with a per-PIN salt and verifies only the right PIN", () => {
    const a = hashPin("4821");
    const b = hashPin("4821");
    expect(a).not.toBe(b); // salted
    expect(a.startsWith("s1$")).toBe(true);
    expect(a).not.toContain("4821");
    expect(verifyPin("4821", a)).toBe(true);
    expect(verifyPin("4822", a)).toBe(false);
    expect(verifyPin("4821", b)).toBe(true);
  });

  it("rejects malformed PINs and stored hashes", () => {
    const h = hashPin("123456");
    expect(verifyPin("12a456", h)).toBe(false);
    expect(verifyPin("123", h)).toBe(false);
    expect(verifyPin("123456", "garbage")).toBe(false);
    expect(verifyPin("123456", "s2$x$y")).toBe(false);
    expect(PIN_PATTERN.test("12345678")).toBe(true);
    expect(PIN_PATTERN.test("123456789")).toBe(false);
  });
});

describe("cashier session tokens", () => {
  const secret = "test-secret-key";
  const now = Date.UTC(2026, 10, 19, 12);
  const session = { s: "staff-1", r: "rest-1", e: Math.floor(now / 1000) + 3600 };

  it("round-trips a valid token", () => {
    expect(verifyPosSession(signPosSession(session, secret), secret, now)).toEqual(session);
  });

  it("rejects tampered, foreign-key and expired tokens", () => {
    const token = signPosSession(session, secret);
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...session, r: "rest-2" })).toString("base64url");
    expect(verifyPosSession(`${forged}.${sig}`, secret, now)).toBeNull();
    expect(verifyPosSession(`${body}.${sig}x`, secret, now)).toBeNull();
    expect(verifyPosSession(token, "other-secret", now)).toBeNull();
    expect(verifyPosSession(token, secret, now + 2 * 3600_000)).toBeNull();
    expect(verifyPosSession(undefined, secret, now)).toBeNull();
    expect(verifyPosSession("no-dot", secret, now)).toBeNull();
  });
});

describe("profit & loss", () => {
  const range = { key: "custom" as const, from: "2026-11-01", to: "2026-11-03", days: 3 };

  it("derives gross/net profit, margins and a zero-filled daily series", () => {
    const report = financeReportSchema.parse({
      revenue: "100000",
      gross_sales: 110000,
      discounts: 10000,
      cogs: 30000,
      orders: 4,
      expenses: 50000,
      expenses_by_category: { rent: 40000, utilities: 10000 },
      by_day: [{ day: "2026-11-02", revenue: 100000, cogs: 30000, orders: 4 }],
      products: [
        { product_id: "a", name_ar: "أ", name_en: "A", quantity: 3, revenue: 60000, cost: 25000 },
        { product_id: "b", name_ar: "ب", name_en: "B", quantity: 1, revenue: 40000, cost: 0 },
      ],
    });
    const s = summarizeFinance(range, report);
    expect(s.grossProfit).toBe(70000);
    expect(s.netProfit).toBe(20000);
    expect(s.grossMargin).toBeCloseTo(0.7);
    expect(s.netMargin).toBeCloseTo(0.2);
    expect(s.averageTicket).toBe(25000);
    expect(s.series.map((d) => d.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(s.series[0]).toMatchObject({ revenue: 0, profit: 0 });
    expect(s.series[1]).toMatchObject({ revenue: 100000, profit: 70000 });
    expect(s.expensesByCategory[0]).toEqual({ category: "rent", amount: 40000 });
    // Dish without a recipe has unknown cost, not 100% margin.
    expect(s.products.find((p) => p.id === "b")?.costKnown).toBe(false);
    expect(s.products[0].id).toBe("b"); // sorted by profit
  });

  it("handles an empty period without dividing by zero", () => {
    const s = summarizeFinance(range, financeReportSchema.parse({}));
    expect(s.revenue).toBe(0);
    expect(s.grossMargin).toBeNull();
    expect(s.averageTicket).toBeNull();
    expect(s.series).toHaveLength(3);
  });

  it("can report a loss", () => {
    const s = summarizeFinance(range, financeReportSchema.parse({ revenue: 1000, cogs: 400, expenses: 5000, orders: 1 }));
    expect(s.netProfit).toBe(-4400);
    expect(s.netMargin).toBeCloseTo(-4.4);
  });
});

describe("dish costing", () => {
  it("sums recipe cost and margin at the menu price", () => {
    const c = dishCosting(14000, [
      { quantity: 0.25, cost_per_unit: 18000 },
      { quantity: 2, cost_per_unit: 250 },
    ]);
    expect(c.cost).toBe(5000);
    expect(c.profit).toBe(9000);
    expect(c.margin).toBeCloseTo(9000 / 14000);
    expect(c.hasRecipe).toBe(true);
  });

  it("marks dishes without a recipe and free items", () => {
    expect(dishCosting(5000, []).hasRecipe).toBe(false);
    expect(dishCosting(0, [{ quantity: 1, cost_per_unit: 10 }]).margin).toBeNull();
  });

  it("converts only within the same dimension", () => {
    expect(convertQuantity(1.5, "kg", "g")).toBe(1500);
    expect(convertQuantity(250, "ml", "l")).toBe(0.25);
    expect(convertQuantity(2, "piece", "piece")).toBe(2);
    expect(convertQuantity(1, "kg", "l")).toBeNull();
    expect(convertQuantity(1, "piece", "g")).toBeNull();
  });
});

describe("fonts and dates", () => {
  it("drops next/font metric fallbacks so Arabic reaches the Arabic face", () => {
    expect(fontStack({ style: { fontFamily: "'Inter', 'Inter Fallback'" } })).toBe("'Inter'");
    expect(fontStack({ style: { fontFamily: "'__Inter_abc', '__Inter_Fallback_abc', sans-serif" } })).toBe("'__Inter_abc', sans-serif");
  });

  it("formats dates with explicit fields (no dateStyle conflict)", () => {
    expect(() => formatDate("2026-11-19T10:30:00Z", "ar", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })).not.toThrow();
    expect(() => formatDate("2026-11-19T10:30:00Z", "en", { timeStyle: "short" })).not.toThrow();
    expect(formatDate("2026-11-19T10:30:00Z", "en")).toContain("2026");
  });
});
