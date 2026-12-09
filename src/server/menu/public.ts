import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { mediaUrl } from "@/lib/site";
import { themeSchema } from "@/lib/validation";
import { isValidSlug } from "@/lib/slug";
import { menuTag, slugTag } from "./cache";
import {
  UNCATEGORIZED_ID,
  type PublicCategory,
  type PublicMenu,
  type PublicProduct,
} from "@/features/public-menu/types";

// Explicit allow-list. Never select("*") for public data.
const RESTAURANT_COLUMNS =
  "id, slug, name_ar, name_en, description_ar, description_en, business_type, logo_path, cover_path, phone, whatsapp, address, maps_url, instagram, currency, default_locale, locales, template, theme, whatsapp_ordering, cashier_ordering, is_published";
const CATEGORY_COLUMNS = "id, name_ar, name_en, description_ar, description_en, image_path, position, is_active";
const PRODUCT_COLUMNS =
  "id, category_id, name_ar, name_en, description_ar, description_en, price, currency, image_path, is_available, is_featured, tags, position";
const OPTION_COLUMNS = "id, product_id, kind, name_ar, name_en, price, position";

/**
 * Loads a menu with the given client. `includeInactive` is used for the owner's
 * preview; guests only see active categories.
 */
export async function loadMenu(
  client: SupabaseClient<Database>,
  where: { slug: string } | { id: string },
  opts: { includeInactive?: boolean; ignorePublished?: boolean } = {},
): Promise<PublicMenu | null> {
  const base = client.from("restaurants").select(RESTAURANT_COLUMNS);
  const { data: r, error } = await ("slug" in where ? base.eq("slug", where.slug) : base.eq("id", where.id)).maybeSingle();
  if (error) throw new Error(`menu load failed: ${error.message}`);
  if (!r) return null;

  const theme = themeSchema.safeParse(r.theme);
  const restaurant = {
    id: r.id,
    slug: r.slug,
    name_ar: r.name_ar,
    name_en: r.name_en,
    description_ar: r.description_ar,
    description_en: r.description_en,
    business_type: r.business_type,
    logo_url: mediaUrl(r.logo_path),
    cover_url: mediaUrl(r.cover_path),
    phone: r.phone,
    whatsapp: r.whatsapp_ordering ? r.whatsapp : null,
    address: r.address,
    maps_url: r.maps_url,
    instagram: r.instagram,
    currency: r.currency,
    default_locale: r.default_locale,
    locales: r.locales,
    template: r.template,
    theme: theme.success ? theme.data : {},
    whatsapp_ordering: r.whatsapp_ordering && Boolean(r.whatsapp),
    cashier_ordering: Boolean(r.cashier_ordering),
    is_published: r.is_published,
  };

  if (!r.is_published && !opts.includeInactive && !opts.ignorePublished) return { restaurant, categories: [] };

  const [cats, prods, opts_] = await Promise.all([
    client.from("categories").select(CATEGORY_COLUMNS).eq("restaurant_id", r.id).order("position"),
    client.from("products").select(PRODUCT_COLUMNS).eq("restaurant_id", r.id).order("position"),
    client.from("product_options").select(OPTION_COLUMNS).eq("restaurant_id", r.id).order("position"),
  ]);
  if (cats.error || prods.error || opts_.error) throw new Error("menu load failed");

  const optionsByProduct = new Map<string, { variants: PublicProduct["variants"]; addons: PublicProduct["addons"] }>();
  for (const o of opts_.data ?? []) {
    const entry = optionsByProduct.get(o.product_id) ?? { variants: [], addons: [] };
    (o.kind === "variant" ? entry.variants : entry.addons).push({
      id: o.id,
      name_ar: o.name_ar,
      name_en: o.name_en,
      price: Number(o.price),
    });
    optionsByProduct.set(o.product_id, entry);
  }

  const activeCats = (cats.data ?? []).filter((c) => opts.includeInactive || c.is_active);
  const activeIds = new Set(activeCats.map((c) => c.id));
  const byCategory = new Map<string, PublicProduct[]>();
  for (const p of prods.data ?? []) {
    const key = p.category_id && activeIds.has(p.category_id) ? p.category_id : p.category_id ? null : UNCATEGORIZED_ID;
    if (!key) continue; // product belongs to a hidden category
    const o = optionsByProduct.get(p.id);
    const list = byCategory.get(key) ?? [];
    list.push({
      id: p.id,
      category_id: p.category_id,
      name_ar: p.name_ar,
      name_en: p.name_en,
      description_ar: p.description_ar,
      description_en: p.description_en,
      price: Number(p.price),
      currency: p.currency ?? r.currency,
      image_url: mediaUrl(p.image_path),
      is_available: p.is_available,
      is_featured: p.is_featured,
      tags: p.tags ?? [],
      variants: o?.variants ?? [],
      addons: o?.addons ?? [],
    });
    byCategory.set(key, list);
  }

  const categories: PublicCategory[] = activeCats
    .map((c) => ({
      id: c.id,
      name_ar: c.name_ar,
      name_en: c.name_en,
      description_ar: c.description_ar,
      description_en: c.description_en,
      image_url: mediaUrl(c.image_path),
      products: byCategory.get(c.id) ?? [],
    }))
    .filter((c) => c.products.length > 0 || opts.includeInactive);
  const loose = byCategory.get(UNCATEGORIZED_ID);
  if (loose?.length) {
    categories.push({
      id: UNCATEGORIZED_ID,
      name_ar: "أخرى",
      name_en: "More",
      description_ar: null,
      description_en: null,
      image_url: null,
      products: loose,
    });
  }
  return { restaurant, categories };
}

/** Cached public menu lookup. Invalidated by `invalidateMenu()` on every mutation. */
export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  "use cache";
  const normalized = slug.toLowerCase();
  cacheTag(slugTag(normalized));
  cacheLife("hours");
  if (!isValidSlug(normalized)) return null;
  const menu = await loadMenu(supabaseAdmin(), { slug: normalized });
  if (menu) cacheTag(menuTag(menu.restaurant.id));
  return menu;
}
