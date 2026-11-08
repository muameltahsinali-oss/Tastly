import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CategoryRow, ProductOptionRow, ProductRow } from "@/lib/supabase/database.types";
import { mediaUrl } from "@/lib/site";

export type OwnerProduct = Omit<ProductRow, "price"> & {
  price: number;
  image_url: string | null;
  options: ProductOptionRow[];
};
export type OwnerCategory = CategoryRow & { image_url: string | null };
export type OwnerMenu = { categories: OwnerCategory[]; products: OwnerProduct[] };

/** Full editable menu for the signed-in owner (RLS-scoped). */
export async function getOwnerMenu(restaurantId: string): Promise<OwnerMenu> {
  const supabase = await createSupabaseServerClient();
  const [cats, prods, opts] = await Promise.all([
    supabase.from("categories").select("*").eq("restaurant_id", restaurantId).order("position"),
    supabase.from("products").select("*").eq("restaurant_id", restaurantId).order("position"),
    supabase.from("product_options").select("*").eq("restaurant_id", restaurantId).order("position"),
  ]);
  if (cats.error || prods.error || opts.error) throw new Error("Failed to load menu");
  const byProduct = new Map<string, ProductOptionRow[]>();
  for (const o of opts.data ?? []) {
    const list = byProduct.get(o.product_id) ?? [];
    list.push({ ...o, price: Number(o.price) });
    byProduct.set(o.product_id, list);
  }
  return {
    categories: (cats.data ?? []).map((c) => ({ ...c, image_url: mediaUrl(c.image_path) })),
    products: (prods.data ?? []).map((p) => ({
      ...p,
      price: Number(p.price),
      image_url: mediaUrl(p.image_path),
      options: byProduct.get(p.id) ?? [],
    })),
  };
}
