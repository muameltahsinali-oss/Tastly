import { z } from "zod";
import { productSchema } from "@/lib/validation";

/**
 * Payload for committing a reviewed import. Items reference either an existing
 * category id or a new category key defined in `new_categories`.
 */
const newCategorySchema = z
  .object({
    key: z.string().min(1).max(40),
    name_ar: z.string().trim().max(80).nullable().optional().transform((v) => v || null),
    name_en: z.string().trim().max(80).nullable().optional().transform((v) => v || null),
  })
  .refine((c) => Boolean(c.name_ar || c.name_en), { message: "name_required" });

const importItemSchema = productSchema.and(
  z.object({
    category_key: z.string().max(40).nullable().optional().transform((v) => v ?? null),
  }),
);

export const importPayloadSchema = z
  .object({
    new_categories: z.array(newCategorySchema).max(50).default([]),
    items: z.array(importItemSchema).min(1).max(300),
  })
  .superRefine((v, ctx) => {
    const keys = new Set(v.new_categories.map((c) => c.key));
    v.items.forEach((item, i) => {
      if (item.category_key && !keys.has(item.category_key)) {
        ctx.addIssue({ code: "custom", path: ["items", i, "category_key"], message: "unknown_category" });
      }
      if (item.category_key && item.category_id) {
        ctx.addIssue({ code: "custom", path: ["items", i], message: "ambiguous_category" });
      }
    });
  });

export type ImportPayload = z.input<typeof importPayloadSchema>;
