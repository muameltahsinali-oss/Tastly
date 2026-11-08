import "server-only";
import { z } from "zod";

export const eventBatchSchema = z.object({
  restaurant_id: z.string().uuid(),
  visitor_id: z.string().uuid(),
  session_id: z.string().uuid(),
  source: z.enum(["qr", "direct", "share", "referral"]).catch("direct"),
  locale: z.enum(["ar", "en"]).nullable().catch(null),
  device: z.enum(["mobile", "tablet", "desktop"]).nullable().catch(null),
  events: z
    .array(
      z.object({
        type: z.enum(["menu_view", "category_view", "product_view", "search", "language_switch", "share", "whatsapp_order"]),
        product_id: z.string().uuid().optional(),
        category_id: z.string().uuid().optional(),
        query: z
          .string()
          .max(200)
          .optional()
          .transform((q) => (q ? q.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 100) : undefined)),
      }),
    )
    .min(1)
    .max(25),
});

export type EventBatch = z.infer<typeof eventBatchSchema>;

/**
 * Drops references to products/categories that don't belong to the restaurant
 * so a malicious client can't pollute another tenant's stats or create FK noise.
 */
export function sanitizeEvents(
  batch: EventBatch,
  owned: { productIds: Set<string>; categoryIds: Set<string> },
) {
  return batch.events
    .filter((e) => (e.type === "search" ? Boolean(e.query) : true))
    .filter((e) => (e.type === "product_view" ? Boolean(e.product_id && owned.productIds.has(e.product_id)) : true))
    .map((e) => ({
      restaurant_id: batch.restaurant_id,
      type: e.type,
      product_id: e.product_id && owned.productIds.has(e.product_id) ? e.product_id : null,
      category_id: e.category_id && owned.categoryIds.has(e.category_id) ? e.category_id : null,
      visitor_id: batch.visitor_id,
      session_id: batch.session_id,
      source: batch.source,
      locale: batch.locale,
      device: batch.device,
      query: e.type === "search" ? (e.query ?? null) : null,
    }));
}
