import { describe, expect, it } from "vitest";
import { draftToImportPayload, parseExtraction } from "@/lib/ai/extraction";
import { findDuplicate, normalizeName, similarity } from "@/lib/text-match";
import { importPayloadSchema } from "@/server/menu/import";

const ctx = {
  currency: "IQD",
  existingCategories: [{ id: "11111111-1111-4111-8111-111111111111", name_ar: "البرغر", name_en: "Burgers" }],
  existingProducts: [{ id: "22222222-2222-4222-8222-222222222222", name_ar: "بطاطا مقلية", name_en: "French Fries" }],
};

describe("text matching", () => {
  it("normalizes Arabic letter variants, diacritics and the article", () => {
    expect(normalizeName("الْبَرْغَر")).toBe(normalizeName("برغر"));
    expect(normalizeName("أكلة")).toBe(normalizeName("اكله"));
  });
  it("detects near-duplicates", () => {
    expect(similarity("Chicken Burger", "chicken burger")).toBe(1);
    expect(findDuplicate({ name_ar: "بطاطا مقليه" }, ctx.existingProducts)?.id).toBe(ctx.existingProducts[0].id);
    expect(findDuplicate({ name_en: "Beef Burger" }, ctx.existingProducts)).toBeNull();
  });
});

describe("parseExtraction (voice example from the spec)", () => {
  // "أضف برغر كلاسيك بسعر 7500 دينار، برغر دجاج بسعر 6500، وبطاطا مقلية بسعر 2500."
  const raw = {
    categories: [{ key: "c1", name_ar: "البرغر", name_en: "Burgers" }],
    products: [
      { name_ar: "برغر كلاسيك", name_en: "Classic Burger", price_text: "7500 دينار", price: 7500, category_key: "c1", confidence: "high" },
      { name_ar: "برغر دجاج", name_en: "Chicken Burger", price_text: "6500", category_key: "c1", confidence: "high" },
      { name_ar: "بطاطا مقلية", name_en: "French Fries", price_text: "2500", confidence: "high" },
    ],
    notes: [],
  };

  it("extracts names and prices and maps to existing categories", () => {
    const d = parseExtraction(raw, ctx);
    expect(d.items).toHaveLength(3);
    expect(d.items.map((i) => i.price)).toEqual([7500, 6500, 2500]);
    expect(d.categories[0].existing_id).toBe(ctx.existingCategories[0].id);
  });

  it("flags duplicates against the existing menu and excludes them by default", () => {
    const d = parseExtraction(raw, ctx);
    const fries = d.items[2];
    expect(fries.issues).toContain("duplicate");
    expect(fries.include).toBe(false);
    expect(fries.duplicate_of?.id).toBe(ctx.existingProducts[0].id);
  });

  it("never trusts a model number that contradicts the literal price text", () => {
    const d = parseExtraction(
      { products: [{ name_ar: "شاي", price_text: "مجاناً", price: 999, confidence: "medium" }] },
      ctx,
    );
    expect(d.items[0].price).toBeNull();
    expect(d.items[0].issues).toContain("price_missing");
  });

  it("parses Iraqi price shorthand and variants", () => {
    const d = parseExtraction(
      {
        products: [
          {
            name_ar: "بيتزا",
            price_text: "",
            confidence: "high",
            variants: [
              { name_ar: "وسط", price_text: "8.500" },
              { name_ar: "كبير", price_text: "12 الف" },
            ],
          },
        ],
      },
      ctx,
    );
    expect(d.items[0].variants.map((v) => v.price)).toEqual([8500, 12000]);
    expect(d.items[0].price).toBe(8500);
  });

  it("drops nameless items, coerces bad confidence and survives garbage fields", () => {
    const d = parseExtraction(
      { products: [{ price_text: "100", confidence: "high" }, { name_en: "Tea", price_text: "500", confidence: "sure!" }] },
      ctx,
    );
    expect(d.items).toHaveLength(1);
    expect(d.items[0].confidence).toBe("low");
  });

  it("rejects non-object model output", () => {
    expect(() => parseExtraction("not json", ctx)).toThrow();
  });

  it("builds a valid import payload from a reviewed draft", () => {
    const d = parseExtraction(raw, ctx);
    const payload = draftToImportPayload(d);
    expect(payload.items).toHaveLength(2); // duplicate excluded
    expect(payload.items[0].category_id).toBe(ctx.existingCategories[0].id);
    expect(payload.new_categories).toHaveLength(0);
    expect(importPayloadSchema.safeParse(payload).success).toBe(true);
  });

  it("import payload validation rejects items without a price", () => {
    const d = parseExtraction({ products: [{ name_en: "Mystery", price_text: "", confidence: "low" }] }, ctx);
    expect(importPayloadSchema.safeParse(draftToImportPayload(d)).success).toBe(false);
  });

  it("import payload validation rejects unknown category keys", () => {
    const r = importPayloadSchema.safeParse({ new_categories: [], items: [{ name_en: "x", price: 1, category_key: "nope" }] });
    expect(r.success).toBe(false);
  });
});
