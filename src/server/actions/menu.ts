"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import {
  bulkProductActionSchema,
  categorySchema,
  productSchema,
  reorderSchema,
  type ProductParsed,
} from "@/lib/validation";
import { planLimits } from "@/lib/plans";
import { assertRestaurant } from "@/server/auth";
import { action, AppError, type ActionResult } from "@/server/result";
import { processImage, removeImages, uploadImage } from "@/server/media";
import { invalidateMenu } from "@/server/menu/cache";
import { importPayloadSchema, type ImportPayload } from "@/server/menu/import";

const uuid = z.string().uuid();

/* ----------------------------------------------------------------- categories */

export async function saveCategoryAction(input: {
  id?: string;
  name_ar?: string | null;
  name_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  is_active?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const data = categorySchema.parse(input);
    const supabase = await createSupabaseServerClient();
    let id: string;
    if (input.id) {
      const { data: row, error } = await supabase
        .from("categories")
        .update(data)
        .eq("id", uuid.parse(input.id))
        .eq("restaurant_id", restaurant.id)
        .select("id")
        .single();
      if (error || !row) throw new AppError("notFound");
      id = row.id;
    } else {
      const { data: last } = await supabase
        .from("categories")
        .select("position")
        .eq("restaurant_id", restaurant.id)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data: row, error } = await supabase
        .from("categories")
        .insert({ ...data, restaurant_id: restaurant.id, position: (last?.position ?? -1) + 1 })
        .select("id")
        .single();
      if (error || !row) throw error ?? new Error("insert failed");
      id = row.id;
    }
    invalidateMenu(restaurant.id, restaurant.slug);
    return { id };
  });
}

export async function deleteCategoryAction(input: {
  id: string;
  deleteProducts: boolean;
}): Promise<ActionResult<{ affectedProducts: number }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const id = uuid.parse(input.id);
    const supabase = await createSupabaseServerClient();

    let imagePaths: (string | null)[] = [];
    if (input.deleteProducts) {
      const { data } = await supabase
        .from("products")
        .select("image_path")
        .eq("restaurant_id", restaurant.id)
        .eq("category_id", id);
      imagePaths = (data ?? []).map((p) => p.image_path);
    }
    const { data: cat } = await supabase.from("categories").select("image_path").eq("id", id).maybeSingle();

    const { data, error } = await supabase.rpc("delete_category", {
      p_restaurant_id: restaurant.id,
      p_category_id: id,
      p_delete_products: Boolean(input.deleteProducts),
    });
    if (error) throw error.code === "P0002" ? new AppError("notFound") : error;
    await removeImages(supabase, restaurant.id, [...imagePaths, cat?.image_path]);
    invalidateMenu(restaurant.id, restaurant.slug);
    return { affectedProducts: data ?? 0 };
  });
}

export async function reorderCategoriesAction(ids: string[]): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = reorderSchema.parse({ ids });
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("reorder_categories", { p_restaurant_id: restaurant.id, p_ids: parsed.ids });
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

/* ------------------------------------------------------------------- products */

function productPayload(p: ProductParsed) {
  const { options, ...rest } = p;
  return {
    data: rest as unknown as Json,
    options: options.map((o) => ({ kind: o.kind, name_ar: o.name_ar, name_en: o.name_en, price: o.price })) as unknown as Json,
  };
}

async function assertCategoryOwned(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, restaurantId: string, categoryId: string | null) {
  if (!categoryId) return;
  const { data } = await supabase
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (!data) throw new AppError("forbidden");
}

async function assertProductQuota(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  restaurantId: string,
  plan: Parameters<typeof planLimits>[0],
  adding: number,
) {
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId);
  if ((count ?? 0) + adding > planLimits(plan).products) throw new AppError("productLimit");
}

/**
 * Create/update a product. FormData carries `payload` (JSON validated by productSchema),
 * optional `image` file and `remove_image=1`.
 */
export async function saveProductAction(fd: FormData): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const rawId = fd.get("id");
    const id = typeof rawId === "string" && rawId ? uuid.parse(rawId) : null;
    let json: unknown;
    try {
      json = JSON.parse(String(fd.get("payload") ?? "{}"));
    } catch {
      throw new AppError("validation");
    }
    const parsed = productSchema.parse(json);
    const supabase = await createSupabaseServerClient();
    await assertCategoryOwned(supabase, restaurant.id, parsed.category_id);
    if (!id) await assertProductQuota(supabase, restaurant.id, restaurant.plan, 1);

    let previousImage: string | null = null;
    if (id) {
      const { data: existing } = await supabase
        .from("products")
        .select("image_path")
        .eq("id", id)
        .eq("restaurant_id", restaurant.id)
        .maybeSingle();
      if (!existing) throw new AppError("notFound");
      previousImage = existing.image_path;
    }

    const { data, options } = productPayload(parsed);
    const { data: savedId, error } = await supabase.rpc("save_product", {
      p_restaurant_id: restaurant.id,
      p_product_id: id,
      p_data: data,
      p_options: options,
    });
    if (error || !savedId) throw error?.code === "P0002" ? new AppError("notFound") : (error ?? new Error("save failed"));

    const file = fd.get("image");
    if (file instanceof File && file.size > 0) {
      const buf = await processImage(file, "product");
      const path = await uploadImage(supabase, restaurant.id, "product", buf);
      const { error: imgErr } = await supabase.from("products").update({ image_path: path }).eq("id", savedId);
      if (imgErr) throw imgErr;
      await removeImages(supabase, restaurant.id, [previousImage]);
    } else if (fd.get("remove_image") === "1" && previousImage) {
      await supabase.from("products").update({ image_path: null }).eq("id", savedId);
      await removeImages(supabase, restaurant.id, [previousImage]);
    }

    invalidateMenu(restaurant.id, restaurant.slug);
    return { id: savedId };
  });
}

export async function duplicateProductAction(input: { id: string; copySuffix: string }): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const id = uuid.parse(input.id);
    const suffix = z.string().max(20).parse(input.copySuffix);
    const supabase = await createSupabaseServerClient();
    await assertProductQuota(supabase, restaurant.id, restaurant.plan, 1);
    const { data: p } = await supabase
      .from("products")
      .select("*, product_options(*)")
      .eq("id", id)
      .eq("restaurant_id", restaurant.id)
      .maybeSingle();
    if (!p) throw new AppError("notFound");
    const withSuffix = (s: string | null) => (s ? `${s} ${suffix}`.slice(0, 120) : s);
    const { data: newId, error } = await supabase.rpc("save_product", {
      p_restaurant_id: restaurant.id,
      p_product_id: null,
      p_data: {
        category_id: p.category_id,
        name_ar: withSuffix(p.name_ar),
        name_en: withSuffix(p.name_en),
        description_ar: p.description_ar,
        description_en: p.description_en,
        price: p.price,
        currency: p.currency,
        is_available: p.is_available,
        is_featured: false,
        tags: p.tags,
      },
      p_options: (p.product_options ?? [])
        .sort((a, b) => a.position - b.position)
        .map((o) => ({ kind: o.kind, name_ar: o.name_ar, name_en: o.name_en, price: o.price })),
    });
    if (error || !newId) throw error ?? new Error("duplicate failed");
    // Images are not shared between products so deleting one never breaks the other.
    invalidateMenu(restaurant.id, restaurant.slug);
    return { id: newId };
  });
}

export async function deleteProductsAction(ids: string[]): Promise<ActionResult<{ deleted: number }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = z.array(uuid).min(1).max(500).parse(ids);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("products")
      .delete()
      .eq("restaurant_id", restaurant.id)
      .in("id", parsed)
      .select("image_path");
    if (error) throw error;
    await removeImages(supabase, restaurant.id, (data ?? []).map((p) => p.image_path));
    invalidateMenu(restaurant.id, restaurant.slug);
    return { deleted: data?.length ?? 0 };
  });
}

export async function bulkProductAction(input: {
  ids: string[];
  action: "available" | "unavailable" | "feature" | "unfeature" | "move" | "delete";
  category_id?: string | null;
}): Promise<ActionResult<{ count: number }>> {
  const parsed = bulkProductActionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation" };
  if (parsed.data.action === "delete") {
    const r = await deleteProductsAction(parsed.data.ids);
    return r.ok ? { ok: true, data: { count: r.data.deleted } } : r;
  }
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const patch =
      parsed.data.action === "available"
        ? { is_available: true }
        : parsed.data.action === "unavailable"
          ? { is_available: false }
          : parsed.data.action === "feature"
            ? { is_featured: true }
            : parsed.data.action === "unfeature"
              ? { is_featured: false }
              : { category_id: parsed.data.category_id ?? null };
    if ("category_id" in patch) await assertCategoryOwned(supabase, restaurant.id, patch.category_id ?? null);
    const { data, error } = await supabase
      .from("products")
      .update(patch)
      .eq("restaurant_id", restaurant.id)
      .in("id", parsed.data.ids)
      .select("id");
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return { count: data?.length ?? 0 };
  });
}

export async function setProductAvailabilityAction(input: { id: string; available: boolean }): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("products")
      .update({ is_available: z.boolean().parse(input.available) })
      .eq("id", uuid.parse(input.id))
      .eq("restaurant_id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

export async function reorderProductsAction(input: { ids: string[]; category_id: string | null }): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = reorderSchema.parse(input);
    const supabase = await createSupabaseServerClient();
    await assertCategoryOwned(supabase, restaurant.id, parsed.category_id ?? null);
    const { error } = await supabase.rpc("reorder_products", {
      p_restaurant_id: restaurant.id,
      p_category_id: parsed.category_id ?? null,
      p_ids: parsed.ids,
    });
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

/* --------------------------------------------------------------------- import */

/** Commits a reviewed import (AI voice/image or CSV) atomically. */
export async function importProductsAction(input: ImportPayload): Promise<ActionResult<{ categories: number; products: number }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = importPayloadSchema.parse(input);
    const supabase = await createSupabaseServerClient();
    await assertProductQuota(supabase, restaurant.id, restaurant.plan, parsed.items.length);
    const referenced = Array.from(new Set(parsed.items.map((i) => i.category_id).filter((v): v is string => Boolean(v))));
    if (referenced.length) {
      const { data } = await supabase.from("categories").select("id").eq("restaurant_id", restaurant.id).in("id", referenced);
      if ((data?.length ?? 0) !== referenced.length) throw new AppError("forbidden");
    }
    const { data, error } = await supabase.rpc("import_products", {
      p_restaurant_id: restaurant.id,
      p_new_categories: parsed.new_categories as unknown as Json,
      p_items: parsed.items as unknown as Json,
    });
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    const result = data as { categories: number; products: number };
    return { categories: result.categories, products: result.products };
  });
}
