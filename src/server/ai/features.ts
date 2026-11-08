import "server-only";
import { z } from "zod";
import { EXTRACTION_JSON_SCHEMA } from "@/lib/ai/extraction";
import type { AiPart } from "./provider";
import { runAi, type AiContext } from "./service";

/**
 * Prompted AI capabilities. Prompts instruct the model; schemas constrain it; callers
 * still validate every response before showing it to the user.
 */

type MenuContext = {
  currency: string;
  categories: { name_ar: string | null; name_en: string | null }[];
};

const EXTRACTION_RULES = (ctx: MenuContext) => `You extract restaurant menu items into JSON for a bilingual (Arabic/English) digital menu in Iraq and the Arab world.
Rules:
- Only output items that are actually present in the input. Never invent items, prices, ingredients or descriptions.
- price_text must contain the price exactly as written or spoken (digits or words), or be empty when no price is given. Only set "price" when you are certain.
- Prices default to ${ctx.currency}. Iraqi menus often write thousands with a dot or comma (7.500 = 7500) or say "7 آلاف"/"سبعة الاف" (= 7000) or "ونص" (= +500 for thousands). Keep the literal text in price_text.
- Write each name in its original language field (Arabic script → name_ar, Latin → name_en). Also add a faithful translation in the other field when it is a common dish name you can translate confidently; otherwise leave it empty.
- Descriptions: copy them only if present in the input (translate faithfully into the other language when present). Do not write marketing copy.
- Category headings in the input become categories (give them keys c1, c2 …) and products reference them via category_key. If the speaker mentions a category ("في قسم المشروبات"), use it.
- Prefer these existing categories when they match: ${JSON.stringify(ctx.categories.slice(0, 50))}.
- Sizes like صغير/وسط/كبير or small/large with separate prices become variants.
- confidence: "high" when name and price are clearly readable/heard, "medium" when slightly unsure, "low" when guessing. Explain uncertainty in "note".
- Put general observations (e.g., unreadable parts) in "notes".`;

export async function extractFromTranscript(ctx: AiContext, transcript: string, menu: MenuContext) {
  return runAi(
    { ...ctx, feature: "voice_extract" },
    {
      model: "default",
      system: EXTRACTION_RULES(menu),
      parts: [{ text: `Spoken input from the restaurant owner (transcribed, may contain recognition errors):\n"""${transcript}"""` }],
      jsonSchema: EXTRACTION_JSON_SCHEMA,
      temperature: 0.1,
    },
  );
}

export async function extractFromFiles(ctx: AiContext, files: { mimeType: string; base64: string }[], menu: MenuContext) {
  const parts: AiPart[] = [
    { text: "Extract every menu item visible in these images/documents. Read Arabic and English. Keep the visual order." },
    ...files.map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.base64 } })),
  ];
  return runAi(
    { ...ctx, feature: "image_extract" },
    { model: "default", system: EXTRACTION_RULES(menu), parts, jsonSchema: EXTRACTION_JSON_SCHEMA, temperature: 0.1, maxOutputTokens: 16384 },
  );
}

/* ----------------------------------------------------------- product photo */

export const PHOTO_JSON_SCHEMA = {
  type: "object",
  properties: {
    is_food: { type: "boolean" },
    name_ar: { type: "string" },
    name_en: { type: "string" },
    description_ar: { type: "string" },
    description_en: { type: "string" },
    category_suggestion: { type: "string" },
    tags: { type: "array", items: { type: "string" }, maxItems: 5 },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
  required: ["is_food", "confidence"],
} as const;

export const photoSuggestionSchema = z.object({
  is_food: z.boolean(),
  name_ar: z.string().max(120).optional().default(""),
  name_en: z.string().max(120).optional().default(""),
  description_ar: z.string().max(400).optional().default(""),
  description_en: z.string().max(400).optional().default(""),
  category_suggestion: z.string().max(80).optional().default(""),
  tags: z.array(z.string().max(30)).max(5).optional().default([]),
  confidence: z.enum(["high", "medium", "low"]).catch("low"),
});

export async function describeProductPhoto(ctx: AiContext, file: { mimeType: string; base64: string }) {
  return runAi(
    { ...ctx, feature: "photo_describe" },
    {
      model: "fast",
      system: `You look at a photo of a single dish or drink for a restaurant menu.
Suggest a likely short dish name (Arabic and English), a one-sentence appetizing description that only mentions what is VISIBLE (no ingredients you cannot see, no prices, no health claims), a category, and up to 5 short tags.
If the image is not food or drink, set is_food=false and leave other fields empty.`,
      parts: [{ text: "Describe this menu item photo." }, { inlineData: { mimeType: file.mimeType, data: file.base64 } }],
      jsonSchema: PHOTO_JSON_SCHEMA,
      temperature: 0.4,
    },
  );
}

/* --------------------------------------------------------- product assist */

export const ASSIST_ACTIONS = [
  "improve_description",
  "write_description",
  "translate",
  "suggest_category",
  "suggest_tags",
  "standardize_name",
  "check",
] as const;
export type AssistAction = (typeof ASSIST_ACTIONS)[number];

export const ASSIST_JSON_SCHEMA = {
  type: "object",
  properties: {
    name_ar: { type: "string" },
    name_en: { type: "string" },
    description_ar: { type: "string" },
    description_en: { type: "string" },
    category: { type: "string", description: "exact name of one existing category, or a new short name" },
    tags: { type: "array", items: { type: "string" }, maxItems: 6 },
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          message_ar: { type: "string" },
          message_en: { type: "string" },
        },
        required: ["field"],
      },
      maxItems: 8,
    },
  },
} as const;

export const assistResultSchema = z.object({
  name_ar: z.string().max(120).optional(),
  name_en: z.string().max(120).optional(),
  description_ar: z.string().max(1000).optional(),
  description_en: z.string().max(1000).optional(),
  category: z.string().max(80).optional(),
  tags: z.array(z.string().max(30)).max(6).optional(),
  issues: z
    .array(z.object({ field: z.string().max(40), message_ar: z.string().max(300).optional(), message_en: z.string().max(300).optional() }))
    .max(8)
    .optional(),
});

export async function productAssist(
  ctx: AiContext,
  action: AssistAction,
  product: {
    name_ar: string | null;
    name_en: string | null;
    description_ar: string | null;
    description_en: string | null;
    price: number | null;
    tags: string[];
    category: string | null;
  },
  extra: { categories: string[]; target?: "ar" | "en"; businessType: string; currency: string },
) {
  const task: Record<AssistAction, string> = {
    improve_description:
      "Rewrite the existing descriptions (both languages) to be clear, appetizing and concise (max 25 words each). Keep every factual detail; add no new ingredients or claims. Return description_ar and description_en.",
    write_description:
      "Write a short appetizing description (max 20 words) in both languages based ONLY on the dish name and category. Use only widely known, generic characteristics of the dish; never invent specific ingredients, origins, sizes or claims. Return description_ar and description_en.",
    translate: `Translate the name and description into ${extra.target === "en" ? "English" : "Arabic"}. Keep dish names recognizable (transliterate well-known Iraqi dish names, e.g. "دولمة" → "Dolma"). Return only the ${extra.target === "en" ? "name_en and description_en" : "name_ar and description_ar"} fields.`,
    suggest_category: `Choose the best category from this list: ${JSON.stringify(extra.categories)}. If none fits, propose a short new category name in the product's main language. Return "category".`,
    suggest_tags:
      "Suggest up to 5 short lowercase tags useful for guests (e.g. spicy, vegetarian, grilled, cold, new, kids). Only tags clearly implied by the name/description. Return \"tags\".",
    standardize_name:
      "Standardize the product name(s): fix spelling, consistent capitalization (Title Case for English), remove prices/emojis/extra symbols. Keep meaning. Return name_ar and/or name_en.",
    check:
      "Review the product for problems: missing translation, missing/odd price, typos, name/description mismatch, description too long, inconsistent naming. Return a list of issues with the field name and short messages in Arabic and English. Return an empty list if everything is fine.",
  };
  return runAi(
    { ...ctx, feature: `assist_${action}` },
    {
      model: "fast",
      system: `You are a careful menu copy editor for a ${extra.businessType} in the Arab world. Arabic must be Modern Standard Arabic that sounds natural to Iraqi guests. Never invent facts. Currency: ${extra.currency}.`,
      parts: [{ text: `Task: ${task[action]}\n\nProduct JSON:\n${JSON.stringify(product)}` }],
      jsonSchema: ASSIST_JSON_SCHEMA,
      temperature: action === "write_description" || action === "improve_description" ? 0.6 : 0.2,
      maxOutputTokens: 2048,
    },
  );
}
