import { describe, expect, it } from "vitest";
import { formatPrice, normalizeDigits, parsePrice } from "@/lib/money";

describe("normalizeDigits", () => {
  it("converts Arabic-Indic and Persian digits", () => {
    expect(normalizeDigits("٧٥٠٠")).toBe("7500");
    expect(normalizeDigits("۲۵۰۰")).toBe("2500");
  });
});

describe("parsePrice", () => {
  it.each([
    ["7500", 7500],
    ["7,500", 7500],
    ["7.500", 7500],
    ["٧٥٠٠", 7500],
    ["٧٬٥٠٠ د.ع", 7500],
    ["7500 دينار", 7500],
    ["7.5 الف", 7500],
    ["سبعة 7 آلاف", 7000],
    ["1,250,000", 1250000],
    [6500, 6500],
  ])("parses %s as IQD", (input, expected) => {
    expect(parsePrice(input, "IQD")).toBe(expected);
  });

  it("keeps decimals for currencies with minor units", () => {
    expect(parsePrice("2.5", "USD")).toBe(2.5);
    expect(parsePrice("2,50", "USD")).toBe(2.5);
    expect(parsePrice("1,234.56", "USD")).toBe(1234.56);
    expect(parsePrice("1.234,56", "EUR")).toBe(1234.56);
    expect(parsePrice("3.999", "USD")).toBe(4);
  });

  it("rounds IQD to whole dinars", () => {
    expect(parsePrice(7500.4, "IQD")).toBe(7500);
  });

  it("rejects invalid values", () => {
    expect(parsePrice("", "IQD")).toBeNull();
    expect(parsePrice("free", "IQD")).toBeNull();
    expect(parsePrice(-5, "IQD")).toBeNull();
    expect(parsePrice(Number.NaN, "IQD")).toBeNull();
    expect(parsePrice(1e15, "IQD")).toBeNull();
    expect(parsePrice(null, "IQD")).toBeNull();
  });
});

describe("formatPrice", () => {
  it("formats IQD without decimals in both locales", () => {
    expect(formatPrice(7500, "IQD", "en")).toBe("7,500 IQD");
    expect(formatPrice(7500, "IQD", "ar")).toMatch(/7.500 د\.ع/);
  });
  it("formats USD with symbol", () => {
    expect(formatPrice(2.5, "USD", "en")).toBe("$2.5");
  });
});
