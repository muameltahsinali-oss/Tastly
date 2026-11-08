import { describe, expect, it } from "vitest";
import { buildOrderMessage, cartTotal, lineKey, unitPrice, whatsappLink, type CartLine } from "@/features/public-menu/order";
import type { PublicProduct } from "@/features/public-menu/types";
import { filterCategories } from "@/features/public-menu/engine";
import { productsToRows, rowsToImport, sanitizeCell } from "@/lib/csv";
import { contrastInk, contrastRatio } from "@/lib/color";
import { eventBatchSchema, sanitizeEvents } from "@/server/analytics/ingest";
import { sniffType } from "@/server/media";
import { pick } from "@/lib/utils";
import { fmt } from "@/i18n/format";
import ar from "@/i18n/messages/ar";
import en from "@/i18n/messages/en";

const kebab: PublicProduct = {
  id: "p1",
  category_id: "c1",
  name_ar: "كباب",
  name_en: "Kebab",
  description_ar: null,
  description_en: null,
  price: 9000,
  currency: "IQD",
  image_url: null,
  is_available: true,
  is_featured: false,
  tags: ["grill"],
  variants: [
    { id: "v1", name_ar: "نفر", name_en: "Single", price: 9000 },
    { id: "v2", name_ar: "نفرين", name_en: "Double", price: 17000 },
  ],
  addons: [{ id: "a1", name_ar: "خبز", name_en: "Bread", price: 500 }],
};

describe("WhatsApp order", () => {
  it("prices variants and add-ons", () => {
    expect(unitPrice({ product: kebab, variantId: "v2", addonIds: ["a1"] })).toBe(17500);
    expect(unitPrice({ product: kebab, variantId: null, addonIds: [] })).toBe(9000);
  });
  it("totals lines and builds a readable message", () => {
    const lines: CartLine[] = [{ key: lineKey("p1", "v2", ["a1"]), product: kebab, variantId: "v2", addonIds: ["a1"], qty: 2 }];
    expect(cartTotal(lines)).toBe(35000);
    const msg = buildOrderMessage({ lines, locale: "en", currency: "IQD", header: "New order", totalLabel: "Total", noteLabel: "Note", note: "No onions" });
    expect(msg).toContain("2 × Kebab (Double، + Bread)");
    expect(msg).toContain("Total: 35,000 IQD");
    expect(msg).toContain("Note: No onions");
    expect(whatsappLink("+964 770 123 4567", msg)).toMatch(/^https:\/\/wa\.me\/9647701234567\?text=/);
  });
  it("line keys are order-independent for add-ons", () => {
    expect(lineKey("p", null, ["b", "a"])).toBe(lineKey("p", null, ["a", "b"]));
  });
});

describe("menu search", () => {
  it("matches across languages, tags and Arabic letter variants", () => {
    const cats = [{ id: "c1", name_ar: "مشويات", name_en: "Grills", description_ar: null, description_en: null, image_url: null, products: [kebab] }];
    expect(filterCategories(cats, "kebab")).toHaveLength(1);
    expect(filterCategories(cats, "كباب")).toHaveLength(1);
    expect(filterCategories(cats, "grill")).toHaveLength(1);
    expect(filterCategories(cats, "pizza")).toHaveLength(0);
  });
});

describe("CSV", () => {
  const existing = [{ id: "c1", name_ar: "المشروبات", name_en: "Drinks" }];
  it("round-trips export → import", () => {
    const rows = productsToRows(
      [{ category_id: "c1", name_ar: "شاي", name_en: "Tea", description_ar: null, description_en: null, price: 750, is_available: true, is_featured: false, tags: ["hot"] }],
      existing,
    );
    const res = rowsToImport(rows, existing, "IQD");
    expect(res.errors).toHaveLength(0);
    expect(res.payload.items[0]).toMatchObject({ name_ar: "شاي", price: 750, category_id: "c1", tags: ["hot"] });
  });
  it("creates new categories once and reports bad rows", () => {
    const res = rowsToImport(
      [
        { category_en: "Desserts", name_en: "Kunafa", price: "4,000" },
        { category_en: "desserts", name_en: "Baklava", price: "3000" },
        { name_en: "No price", price: "" },
        { price: "100" },
      ],
      existing,
      "IQD",
    );
    expect(res.payload.new_categories).toHaveLength(1);
    expect(res.payload.items.map((i) => i.category_key)).toEqual(["c1", "c1"]);
    expect(res.errors).toEqual([
      { row: 4, reason: "price" },
      { row: 5, reason: "name" },
    ]);
  });
  it("neutralizes formula injection on export", () => {
    expect(sanitizeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(sanitizeCell("Tea")).toBe("Tea");
  });
});

describe("analytics ingestion sanitization", () => {
  const base = {
    restaurant_id: "11111111-1111-4111-8111-111111111111",
    visitor_id: "22222222-2222-4222-8222-222222222222",
    session_id: "33333333-3333-4333-8333-333333333333",
    source: "qr",
    locale: "ar",
    device: "mobile",
  };
  it("drops cross-tenant product references and empty searches", () => {
    const batch = eventBatchSchema.parse({
      ...base,
      events: [
        { type: "menu_view" },
        { type: "product_view", product_id: "44444444-4444-4444-8444-444444444444" },
        { type: "product_view", product_id: "55555555-5555-4555-8555-555555555555" },
        { type: "search", query: "  " },
        { type: "search", query: "burger" },
      ],
    });
    const rows = sanitizeEvents(batch, { productIds: new Set(["44444444-4444-4444-8444-444444444444"]), categoryIds: new Set() });
    expect(rows.map((r) => r.type)).toEqual(["menu_view", "product_view", "search"]);
    expect(rows[2].query).toBe("burger");
  });
  it("rejects oversized batches and bad ids; coerces unknown enums", () => {
    expect(eventBatchSchema.safeParse({ ...base, events: Array(26).fill({ type: "menu_view" }) }).success).toBe(false);
    expect(eventBatchSchema.safeParse({ ...base, visitor_id: "x", events: [{ type: "menu_view" }] }).success).toBe(false);
    const p = eventBatchSchema.parse({ ...base, source: "evil", device: "fridge", events: [{ type: "menu_view" }] });
    expect(p.source).toBe("direct");
    expect(p.device).toBeNull();
  });
});

describe("upload sniffing", () => {
  it("identifies files by magic bytes, not names", () => {
    expect(sniffType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("jpeg");
    expect(sniffType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("png");
    expect(sniffType(new TextEncoder().encode("<svg onload=alert(1)>xxxxxx"))).toBeNull();
    expect(sniffType(new TextEncoder().encode("%PDF-1.7 xxxxxxx"))).toBe("pdf");
  });
});

describe("misc helpers", () => {
  it("picks the requested language with fallback", () => {
    expect(pick("en", "شاي", null)).toBe("شاي");
    expect(pick("ar", "شاي", "Tea")).toBe("شاي");
  });
  it("chooses readable ink on accents", () => {
    expect(contrastInk("#161512")).toBe("#ffffff");
    expect(contrastInk("#ffd43b")).toBe("#111111");
    expect(contrastRatio("#b4441f", "#ffffff")).toBeGreaterThan(4.5);
  });
  it("formats placeholders", () => {
    expect(fmt("{count} items", { count: 3 })).toBe("3 items");
    expect(fmt("{missing}", {})).toBe("{missing}");
  });
});

describe("i18n dictionaries", () => {
  const keys = (o: object, p = ""): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  it("Arabic and English have identical keys and no empty strings", () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
    const empty = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? (v.trim() ? [] : [k]) : empty(v)));
    expect(empty(ar)).toEqual([]);
    expect(empty(en)).toEqual([]);
  });
  it("placeholders match between languages", () => {
    const ph = (o: object, p = ""): Record<string, string> =>
      Object.fromEntries(
        Object.entries(o).flatMap(([k, v]) =>
          typeof v === "string" ? [[`${p}${k}`, (v.match(/\{\w+\}/g) ?? []).sort().join(",")]] : Object.entries(ph(v, `${p}${k}.`)),
        ),
      );
    expect(ph(ar)).toEqual(ph(en));
  });
});
