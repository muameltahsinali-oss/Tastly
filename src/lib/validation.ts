import { z } from "zod";
import { CURRENCIES, MAX_PRICE, parsePrice } from "./money";
import { isValidSlug } from "./slug";

/**
 * Central validation schemas. Used by server actions, route handlers and AI output
 * post-processing. Forms may reuse them client-side for instant feedback, but the
 * server ALWAYS re-validates.
 */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const localeSchema = z.enum(["ar", "en"]);
export const currencySchema = z.enum(CURRENCIES.map((c) => c.code) as [string, ...string[]]);
export const businessTypeSchema = z.enum([
  "restaurant",
  "cafe",
  "bakery",
  "dessert_shop",
  "fast_food",
  "fine_dining",
  "other",
]);
export const templateSchema = z.enum(["editorial", "vibrant", "luxury", "heritage"]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(isValidSlug, { message: "invalid_slug" });

export const priceSchema = z
  .union([z.number(), z.string()])
  .transform((v, ctx) => {
    const p = parsePrice(v);
    if (p === null) {
      ctx.addIssue({ code: "custom", message: "invalid_price" });
      return z.NEVER;
    }
    return p;
  })
  .pipe(z.number().min(0).max(MAX_PRICE));

const bilingualName = <T extends z.ZodRawShape>(shape: T, max: number) =>
  z
    .object({ name_ar: optionalText(max), name_en: optionalText(max), ...shape })
    .refine(
      (v) => {
        const named = v as { name_ar?: string | null; name_en?: string | null };
        return Boolean(named.name_ar || named.name_en);
      },
      { message: "name_required", path: ["name_ar"] },
    );

export const phoneSchema = z
  .string()
  .trim()
  .max(32)
  .regex(/^[+0-9 ()-]*$/, "invalid_phone")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const whatsappSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^0-9]/g, ""))
  .refine((v) => v === "" || /^[0-9]{8,15}$/.test(v), "invalid_whatsapp")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const restaurantProfileSchema = bilingualName(
  {
    business_type: businessTypeSchema,
    description_ar: optionalText(600),
    description_en: optionalText(600),
    phone: phoneSchema,
    whatsapp: whatsappSchema,
    address: optionalText(240),
    instagram: optionalText(60).transform((v) => (v ? v.replace(/^@/, "") : v)),
    maps_url: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .transform((v) => v ?? null)
      .refine((v) => v === null || /^https:\/\/[^\s]+$/.test(v), "invalid_url"),
    slug: slugSchema,
  },
  120,
);
export type RestaurantProfileInput = z.input<typeof restaurantProfileSchema>;

export const restaurantLocaleSchema = z
  .object({
    locales: z.array(localeSchema).min(1).max(2),
    default_locale: localeSchema,
    currency: currencySchema,
  })
  .refine((v) => v.locales.includes(v.default_locale), {
    message: "default_locale_not_enabled",
    path: ["default_locale"],
  });

export const themeSchema = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  showImages: z.boolean().optional(),
  compact: z.boolean().optional(),
  showFeatured: z.boolean().optional(),
});
export type ThemeSettings = z.infer<typeof themeSchema>;

export const designSchema = z.object({ template: templateSchema, theme: themeSchema });

export const categorySchema = bilingualName(
  {
    description_ar: optionalText(300),
    description_en: optionalText(300),
    is_active: z.boolean().default(true),
  },
  80,
);
export type CategoryInput = z.input<typeof categorySchema>;

export const productOptionSchema = z
  .object({
    id: z.string().uuid().optional(),
    kind: z.enum(["variant", "addon"]),
    name_ar: optionalText(80),
    name_en: optionalText(80),
    price: priceSchema,
  })
  .refine((v) => Boolean(v.name_ar || v.name_en), { message: "name_required", path: ["name_ar"] });

export const tagSchema = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .transform((t) => t.toLowerCase());

export const productSchema = bilingualName(
  {
    description_ar: optionalText(1000),
    description_en: optionalText(1000),
    price: priceSchema,
    currency: currencySchema.nullable().optional().transform((v) => v ?? null),
    category_id: z.string().uuid().nullable().optional().transform((v) => v ?? null),
    is_available: z.boolean().default(true),
    is_featured: z.boolean().default(false),
    tags: z
      .array(tagSchema)
      .max(12)
      .default([])
      .transform((tags) => Array.from(new Set(tags))),
    options: z.array(productOptionSchema).max(30).default([]),
  },
  120,
);
export type ProductInput = z.input<typeof productSchema>;
export type ProductParsed = z.output<typeof productSchema>;

export const reorderSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(1000),
  category_id: z.string().uuid().nullable().optional(),
});

export const bulkProductActionSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  action: z.enum(["available", "unavailable", "feature", "unfeature", "move", "delete"]),
  category_id: z.string().uuid().nullable().optional(),
});

/** Turns a zod error into { field: messageKey } for form display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
