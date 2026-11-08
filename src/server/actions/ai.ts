"use server";

import { z } from "zod";
import { assertRestaurant } from "@/server/auth";
import { action, AppError, type ActionResult } from "@/server/result";
import { getOwnerMenu } from "@/server/menu/owner";
import { sniffType, MAX_UPLOAD_BYTES } from "@/server/media";
import {
  ASSIST_ACTIONS,
  assistResultSchema,
  describeProductPhoto,
  photoSuggestionSchema,
  productAssist,
} from "@/server/ai/features";
import { findDuplicate } from "@/lib/text-match";
import { pick } from "@/lib/utils";

const assistInput = z.object({
  action: z.enum(ASSIST_ACTIONS),
  target: z.enum(["ar", "en"]).optional(),
  product: z.object({
    id: z.string().uuid().nullable().optional(),
    name_ar: z.string().max(120).nullable(),
    name_en: z.string().max(120).nullable(),
    description_ar: z.string().max(1000).nullable(),
    description_en: z.string().max(1000).nullable(),
    price: z.number().nullable(),
    tags: z.array(z.string().max(30)).max(12),
    category_id: z.string().uuid().nullable(),
  }),
});

export type AssistSuggestion = z.infer<typeof assistResultSchema> & {
  category_id?: string | null;
  duplicates?: { id: string; name: string }[];
};

/**
 * AI product assistant. Returns suggestions only — the editor shows them as
 * reviewable, undoable changes and nothing is persisted until the user saves.
 */
export async function aiAssistAction(input: z.input<typeof assistInput>): Promise<ActionResult<AssistSuggestion>> {
  return action(async () => {
    const { user, restaurant } = await assertRestaurant();
    const { action: act, target, product } = assistInput.parse(input);
    const menu = await getOwnerMenu(restaurant.id);
    const catName = (id: string | null) => {
      const c = menu.categories.find((x) => x.id === id);
      return c ? pick(restaurant.default_locale, c.name_ar, c.name_en) : null;
    };

    const res = await productAssist(
      { userId: user.id, restaurantId: restaurant.id, plan: restaurant.plan, feature: "" },
      act,
      {
        name_ar: product.name_ar,
        name_en: product.name_en,
        description_ar: product.description_ar,
        description_en: product.description_en,
        price: product.price,
        tags: product.tags,
        category: catName(product.category_id),
      },
      {
        categories: menu.categories.map((c) => pick(restaurant.default_locale, c.name_ar, c.name_en)),
        target,
        businessType: restaurant.business_type,
        currency: restaurant.currency,
      },
    );
    const parsed = assistResultSchema.safeParse(res.data);
    if (!parsed.success) throw new AppError("aiFailed");
    const out: AssistSuggestion = { ...parsed.data };

    if (act === "suggest_category" && out.category) {
      const match = menu.categories.find(
        (c) => c.name_ar?.trim() === out.category?.trim() || c.name_en?.trim().toLowerCase() === out.category?.trim().toLowerCase(),
      );
      out.category_id = match?.id ?? null;
    }
    if (act === "check") {
      const others = menu.products.filter((p) => p.id !== product.id);
      const dup = findDuplicate(product, others);
      out.duplicates = dup ? [{ id: dup.id, name: pick(restaurant.default_locale, dup.name_ar, dup.name_en) }] : [];
    }
    // Keep only fields relevant to the action so the UI never applies unrelated changes.
    const keep: Record<string, (keyof AssistSuggestion)[]> = {
      improve_description: ["description_ar", "description_en"],
      write_description: ["description_ar", "description_en"],
      translate: target === "en" ? ["name_en", "description_en"] : ["name_ar", "description_ar"],
      suggest_category: ["category", "category_id"],
      suggest_tags: ["tags"],
      standardize_name: ["name_ar", "name_en"],
      check: ["issues", "duplicates"],
    };
    return Object.fromEntries(Object.entries(out).filter(([k]) => keep[act].includes(k as keyof AssistSuggestion))) as AssistSuggestion;
  });
}

export async function describePhotoAction(fd: FormData): Promise<ActionResult<z.infer<typeof photoSuggestionSchema>>> {
  return action(async () => {
    const { user, restaurant } = await assertRestaurant();
    const file = fd.get("image");
    if (!(file instanceof File) || file.size === 0) throw new AppError("uploadType");
    if (file.size > MAX_UPLOAD_BYTES) throw new AppError("uploadSize");
    const buf = new Uint8Array(await file.arrayBuffer());
    const type = sniffType(buf);
    if (type !== "jpeg" && type !== "png" && type !== "webp") throw new AppError("uploadType");
    const res = await describeProductPhoto(
      { userId: user.id, restaurantId: restaurant.id, plan: restaurant.plan, feature: "" },
      { mimeType: `image/${type}`, base64: Buffer.from(buf).toString("base64") },
    );
    const parsed = photoSuggestionSchema.safeParse(res.data);
    if (!parsed.success) throw new AppError("aiFailed");
    return parsed.data;
  });
}
