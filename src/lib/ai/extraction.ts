import { z } from "zod";
import { parsePrice } from "@/lib/money";
import { findDuplicate, similarity, type NamedItem } from "@/lib/text-match";

/**
 * Contract + post-processing for AI menu extraction (voice transcript or image/PDF).
 * The model output is untrusted: it is schema-validated, prices are re-parsed with our
 * own parser, categories are matched to existing ones, duplicates are flagged and
 * anything uncertain is marked for review. Nothing here writes to the database.
 */

/**
 * JSON Schema sent to the model (Gemini responseJsonSchema subset).
 * No large maxItems: Gemini rejects them (400 INVALID_ARGUMENT). List sizes are
 * enforced by rawSchema after the response instead.
 */
export const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  properties: {
    categories: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string", description: "short unique id like c1, c2" },
          name_ar: { type: "string" },
          name_en: { type: "string" },
        },
        required: ["key"],
      },
    },
    products: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name_ar: { type: "string" },
          name_en: { type: "string" },
          description_ar: { type: "string" },
          description_en: { type: "string" },
          price_text: { type: "string", description: "price exactly as written/spoken, empty if none" },
          price: { type: "number", description: "numeric price if certain, omit otherwise" },
          category_key: { type: "string" },
          variants: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name_ar: { type: "string" },
                name_en: { type: "string" },
                price_text: { type: "string" },
              },
            },
          },
          tags: { type: "array", items: { type: "string" }, maxItems: 6 },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          note: { type: "string", description: "why something is uncertain" },
        },
        required: ["confidence"],
      },
    },
    notes: { type: "array", items: { type: "string" }, maxItems: 10 },
  },
  required: ["products"],
} as const;

const str = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v ?? "").replace(/\s+/g, " ").trim() || null);

const rawSchema = z.object({
  categories: z
    .array(z.object({ key: z.string().min(1).max(40), name_ar: str, name_en: str }))
    .max(40)
    .default([]),
  products: z
    .array(
      z.object({
        name_ar: str,
        name_en: str,
        description_ar: str,
        description_en: str,
        price_text: str,
        price: z.number().nullable().optional(),
        category_key: str,
        variants: z.array(z.object({ name_ar: str, name_en: str, price_text: str })).max(12).default([]),
        tags: z.array(z.string()).max(12).default([]),
        confidence: z.enum(["high", "medium", "low"]).catch("low"),
        note: str,
      }),
    )
    .max(300)
    .default([]),
  notes: z.array(z.string()).max(10).default([]),
});

export type RawExtraction = z.infer<typeof rawSchema>;

export type ReviewCategory = {
  key: string;
  name_ar: string | null;
  name_en: string | null;
  existing_id: string | null; // matched to an existing category → no new category created
};

export type ReviewItem = {
  id: string;
  include: boolean;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  price: number | null;
  price_text: string | null;
  category_key: string | null;
  variants: { name_ar: string | null; name_en: string | null; price: number | null }[];
  tags: string[];
  confidence: "high" | "medium" | "low";
  issues: ("price_missing" | "name_missing" | "low_confidence" | "duplicate")[];
  duplicate_of: { id: string; name: string } | null;
  note: string | null;
};

export type ReviewDraft = { categories: ReviewCategory[]; items: ReviewItem[]; notes: string[] };

export function parseExtraction(
  raw: unknown,
  ctx: {
    currency: string;
    existingCategories: NamedItem[];
    existingProducts: NamedItem[];
  },
): ReviewDraft {
  const data = rawSchema.parse(raw);

  const categories: ReviewCategory[] = [];
  const keyMap = new Map<string, string>();
  for (const c of data.categories) {
    if (!c.name_ar && !c.name_en) continue;
    const match = ctx.existingCategories.find(
      (e) =>
        (c.name_ar && e.name_ar && similarity(c.name_ar, e.name_ar) >= 0.85) ||
        (c.name_en && e.name_en && similarity(c.name_en, e.name_en) >= 0.85),
    );
    const key = `k${categories.length + 1}`;
    keyMap.set(c.key, key);
    categories.push({
      key,
      name_ar: c.name_ar?.slice(0, 80) ?? null,
      name_en: c.name_en?.slice(0, 80) ?? null,
      existing_id: match?.id ?? null,
    });
  }

  const seen: NamedItem[] = [];
  const items: ReviewItem[] = data.products
    .filter((p) => p.name_ar || p.name_en)
    .map((p, i) => {
      // Prefer our own parse of the literal text; fall back to model's number only if text absent.
      const fromText = p.price_text ? parsePrice(p.price_text, ctx.currency) : null;
      const fromNumber = typeof p.price === "number" ? parsePrice(p.price, ctx.currency) : null;
      const price = fromText ?? (p.price_text ? null : fromNumber);
      const variants = p.variants
        .filter((v) => v.name_ar || v.name_en)
        .map((v) => ({
          name_ar: v.name_ar?.slice(0, 80) ?? null,
          name_en: v.name_en?.slice(0, 80) ?? null,
          price: v.price_text ? parsePrice(v.price_text, ctx.currency) : null,
        }));
      const duplicate =
        findDuplicate(p, ctx.existingProducts) ?? findDuplicate(p, seen);
      const issues: ReviewItem["issues"] = [];
      const effectivePrice = price ?? (variants.length && variants.every((v) => v.price !== null) ? Math.min(...variants.map((v) => v.price as number)) : null);
      if (effectivePrice === null) issues.push("price_missing");
      if (p.confidence === "low") issues.push("low_confidence");
      if (duplicate) issues.push("duplicate");
      const id = `item-${i + 1}`;
      seen.push({ id, name_ar: p.name_ar, name_en: p.name_en });
      return {
        id,
        include: !duplicate,
        name_ar: p.name_ar?.slice(0, 120) ?? null,
        name_en: p.name_en?.slice(0, 120) ?? null,
        description_ar: p.description_ar?.slice(0, 1000) ?? null,
        description_en: p.description_en?.slice(0, 1000) ?? null,
        price: effectivePrice,
        price_text: p.price_text,
        category_key: p.category_key ? (keyMap.get(p.category_key) ?? null) : null,
        variants: variants.filter((v) => v.price !== null || variants.length > 0),
        tags: Array.from(new Set(p.tags.map((t) => t.trim().toLowerCase()).filter((t) => t && t.length <= 30))).slice(0, 12),
        confidence: p.confidence,
        issues,
        duplicate_of: duplicate ? { id: duplicate.id, name: duplicate.name_ar || duplicate.name_en || "" } : null,
        note: p.note,
      };
    });

  return { categories, items, notes: data.notes.map((n) => n.slice(0, 300)) };
}

/**
 * Converts the user-reviewed draft into the import payload accepted by
 * importProductsAction. Items without a price are rejected by validation there.
 */
export function draftToImportPayload(draft: ReviewDraft) {
  const included = draft.items.filter((i) => i.include);
  const usedKeys = new Set(included.map((i) => i.category_key).filter(Boolean) as string[]);
  const newCategories = draft.categories
    .filter((c) => usedKeys.has(c.key) && !c.existing_id)
    .map((c) => ({ key: c.key, name_ar: c.name_ar, name_en: c.name_en }));
  const existingByKey = new Map(draft.categories.filter((c) => c.existing_id).map((c) => [c.key, c.existing_id as string]));
  return {
    new_categories: newCategories,
    items: included.map((i) => {
      const existingId = i.category_key ? existingByKey.get(i.category_key) : undefined;
      return {
        name_ar: i.name_ar,
        name_en: i.name_en,
        description_ar: i.description_ar,
        description_en: i.description_en,
        price: i.price ?? NaN,
        category_id: existingId ?? null,
        category_key: existingId ? null : i.category_key,
        tags: i.tags,
        is_available: true,
        is_featured: false,
        options: i.variants
          .filter((v) => v.price !== null && (v.name_ar || v.name_en))
          .map((v) => ({ kind: "variant" as const, name_ar: v.name_ar, name_en: v.name_en, price: v.price as number })),
      };
    }),
  };
}
