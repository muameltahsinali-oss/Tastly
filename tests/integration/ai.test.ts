import { describe, expect, it } from "vitest";
import { hasSupabase } from "./helpers";

/**
 * Live provider test (costs a few Gemini tokens). Runs only when GEMINI_API_KEY and
 * Supabase credentials are configured. Verifies the real model + our parser handle the
 * Arabic voice example from the product spec end to end.
 */
const hasGemini = Boolean(process.env.GEMINI_API_KEY);

describe.skipIf(!hasGemini || !hasSupabase)("Gemini extraction (live)", () => {
  it("extracts the spec's Arabic voice example into reviewable products", async () => {
    const { geminiProvider } = await import("@/server/ai/gemini");
    const { EXTRACTION_JSON_SCHEMA, parseExtraction } = await import("@/lib/ai/extraction");
    const res = await geminiProvider.generateJson(
      {
        model: "default",
        system: "Extract restaurant menu items. Keep price_text literal. Currency IQD. Never invent items.",
        parts: [{ text: "أضف برغر كلاسيك بسعر 7500 دينار، برغر دجاج بسعر 6500، وبطاطا مقلية بسعر 2500." }],
        jsonSchema: EXTRACTION_JSON_SCHEMA,
        temperature: 0,
      },
      AbortSignal.timeout(60_000),
    );
    const draft = parseExtraction(res.data, { currency: "IQD", existingCategories: [], existingProducts: [] });
    const prices = draft.items.map((i) => i.price).sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(prices).toEqual([2500, 6500, 7500]);
    expect(draft.items.every((i) => i.name_ar)).toBe(true);
  }, 90_000);
});

describe.skipIf(hasGemini && hasSupabase)("Gemini extraction (live)", () => {
  it.skip("SKIPPED: GEMINI_API_KEY and/or Supabase credentials not configured", () => {});
});
