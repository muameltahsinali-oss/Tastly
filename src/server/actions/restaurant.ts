"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { RestaurantRow } from "@/lib/supabase/database.types";
import {
  designSchema,
  restaurantLocaleSchema,
  restaurantProfileSchema,
  slugSchema,
} from "@/lib/validation";
import { isValidSlug, slugCandidate } from "@/lib/slug";
import { assertRestaurant, getMyRestaurant, getSessionUser, AuthError } from "@/server/auth";
import { action, AppError, type ActionResult } from "@/server/result";
import { MEDIA_BUCKET, processImage, removeImages, uploadImage, type ImageKind } from "@/server/media";
import { invalidateMenu } from "@/server/menu/cache";

function str(fd: FormData, key: string): string | undefined {
  const v = fd.get(key);
  return typeof v === "string" ? v : undefined;
}

function fileOf(fd: FormData, key: string): File | null {
  const v = fd.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

function isUniqueViolation(error: { code?: string } | null) {
  return error?.code === "23505";
}

/** Checks slug availability across all tenants (read-only, boolean result only). */
async function slugAvailable(slug: string, exceptRestaurantId?: string): Promise<boolean> {
  if (!isValidSlug(slug)) return false;
  const { data, error } = await supabaseAdmin().from("restaurants").select("id").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return !data || data.id === exceptRestaurantId;
}

export async function suggestSlugAction(name: string): Promise<ActionResult<{ slug: string }>> {
  return action(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthError("unauthorized");
    const current = await getMyRestaurant();
    const base = slugCandidate(String(name ?? "").slice(0, 120));
    if (await slugAvailable(base, current?.id)) return { slug: base };
    for (let i = 0; i < 5; i++) {
      const candidate = slugCandidate(base, Math.random().toString(36).slice(2, 6));
      if (await slugAvailable(candidate, current?.id)) return { slug: candidate };
    }
    throw new AppError("slug_taken");
  });
}

export async function checkSlugAction(slug: string): Promise<ActionResult<{ available: boolean }>> {
  return action(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthError("unauthorized");
    const parsed = slugSchema.safeParse(slug);
    if (!parsed.success) return { available: false };
    const current = await getMyRestaurant();
    return { available: await slugAvailable(parsed.data, current?.id) };
  });
}

function profileFromForm(fd: FormData) {
  return restaurantProfileSchema.parse({
    name_ar: str(fd, "name_ar"),
    name_en: str(fd, "name_en"),
    business_type: str(fd, "business_type"),
    description_ar: str(fd, "description_ar"),
    description_en: str(fd, "description_en"),
    phone: str(fd, "phone"),
    whatsapp: str(fd, "whatsapp"),
    address: str(fd, "address"),
    instagram: str(fd, "instagram"),
    maps_url: str(fd, "maps_url"),
    slug: str(fd, "slug"),
  });
}

async function applyImages(
  fd: FormData,
  restaurant: Pick<RestaurantRow, "id" | "logo_path" | "cover_path">,
): Promise<Partial<Pick<RestaurantRow, "logo_path" | "cover_path">>> {
  const supabase = await createSupabaseServerClient();
  const patch: Partial<Pick<RestaurantRow, "logo_path" | "cover_path">> = {};
  const stale: (string | null)[] = [];
  for (const kind of ["logo", "cover"] as const) {
    const key = `${kind}_path` as const;
    const file = fileOf(fd, kind);
    if (file) {
      const buf = await processImage(file, kind as ImageKind);
      patch[key] = await uploadImage(supabase, restaurant.id, kind, buf);
      stale.push(restaurant[key]);
    } else if (str(fd, `remove_${kind}`) === "1") {
      patch[key] = null;
      stale.push(restaurant[key]);
    }
  }
  if (stale.length) await removeImages(supabase, restaurant.id, stale);
  return patch;
}

/**
 * Onboarding step 1 and Settings → Profile. Creates the restaurant on first save.
 */
export async function saveRestaurantProfileAction(fd: FormData): Promise<ActionResult<{ id: string; slug: string }>> {
  return action(async () => {
    const user = await getSessionUser();
    if (!user) throw new AuthError("unauthorized");
    const profile = profileFromForm(fd);
    const supabase = await createSupabaseServerClient();
    const existing = await getMyRestaurant();
    const fromOnboarding = str(fd, "onboarding") === "1";

    if (!(await slugAvailable(profile.slug, existing?.id))) throw new AppError("slug_taken");

    let row: Pick<RestaurantRow, "id" | "slug" | "logo_path" | "cover_path">;
    if (!existing) {
      const uiLocale = str(fd, "ui_locale") === "en" ? "en" : "ar";
      const { data, error } = await supabase
        .from("restaurants")
        .insert({
          ...profile,
          owner_id: user.id,
          default_locale: uiLocale,
          onboarding_step: 2,
        })
        .select("id, slug, logo_path, cover_path")
        .single();
      if (isUniqueViolation(error)) throw new AppError("slug_taken");
      if (error || !data) throw error ?? new Error("insert failed");
      row = data;
    } else {
      const { data, error } = await supabase
        .from("restaurants")
        .update({
          ...profile,
          ...(fromOnboarding ? { onboarding_step: Math.max(existing.onboarding_step, 2) } : {}),
        })
        .eq("id", existing.id)
        .select("id, slug, logo_path, cover_path")
        .single();
      if (isUniqueViolation(error)) throw new AppError("slug_taken");
      if (error || !data) throw error ?? new Error("update failed");
      row = data;
    }

    const images = await applyImages(fd, row);
    if (Object.keys(images).length) {
      const { error } = await supabase.from("restaurants").update(images).eq("id", row.id);
      if (error) throw error;
    }
    invalidateMenu(row.id, row.slug, existing?.slug);
    return { id: row.id, slug: row.slug };
  });
}

export async function saveRestaurantLocalesAction(input: {
  locales: string[];
  default_locale: string;
  currency: string;
  onboarding?: boolean;
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = restaurantLocaleSchema.parse(input);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("restaurants")
      .update({
        locales: parsed.locales,
        default_locale: parsed.default_locale,
        currency: parsed.currency,
        ...(input.onboarding ? { onboarding_step: Math.max(restaurant.onboarding_step, 3) } : {}),
      })
      .eq("id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

export async function saveDesignAction(input: {
  template: string;
  theme: unknown;
  onboarding?: boolean;
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = designSchema.parse({ template: input.template, theme: input.theme ?? {} });
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("restaurants")
      .update({
        template: parsed.template,
        theme: parsed.theme,
        ...(input.onboarding ? { onboarding_step: Math.max(restaurant.onboarding_step, 4) } : {}),
      })
      .eq("id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

export async function setOnboardingStepAction(step: number): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const s = z.number().int().min(1).max(5).parse(step);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("restaurants")
      .update({ onboarding_step: Math.max(restaurant.onboarding_step, s) })
      .eq("id", restaurant.id);
    if (error) throw error;
    return null;
  });
}

/** Publishes/unpublishes. Publishing from onboarding also completes onboarding. */
export async function setPublishedAction(input: {
  published: boolean;
  completeOnboarding?: boolean;
}): Promise<ActionResult<{ published: boolean }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("restaurants")
      .update({
        is_published: input.published,
        published_at: input.published ? (restaurant.published_at ?? now) : restaurant.published_at,
        ...(input.completeOnboarding
          ? { onboarding_step: 5, onboarding_completed_at: restaurant.onboarding_completed_at ?? now }
          : {}),
      })
      .eq("id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return { published: input.published };
  });
}

export async function updateMenuSettingsAction(input: { whatsapp_ordering: boolean }): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const parsed = z.object({ whatsapp_ordering: z.boolean() }).parse(input);
    if (parsed.whatsapp_ordering && !restaurant.whatsapp) throw new AppError("invalid_whatsapp");
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("restaurants").update(parsed).eq("id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}

/** Final onboarding step: marks setup complete so the dashboard becomes available. */
export async function completeOnboardingAction(): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    if (restaurant.onboarding_completed_at) return null;
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("restaurants")
      .update({ onboarding_step: 5, onboarding_completed_at: new Date().toISOString() })
      .eq("id", restaurant.id);
    if (error) throw error;
    return null;
  });
}

/** Permanently deletes the tenant: storage objects first, then the row (cascades). */
export async function deleteRestaurantAction(confirmSlug: string): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    if (String(confirmSlug).trim().toLowerCase() !== restaurant.slug) throw new AppError("validation");
    const supabase = await createSupabaseServerClient();
    for (const folder of ["logo", "cover", "product", "category"]) {
      const { data } = await supabase.storage.from(MEDIA_BUCKET).list(`${restaurant.id}/${folder}`, { limit: 1000 });
      if (data?.length) await removeImages(supabase, restaurant.id, data.map((o) => `${restaurant.id}/${folder}/${o.name}`));
    }
    const { error } = await supabase.from("restaurants").delete().eq("id", restaurant.id);
    if (error) throw error;
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}
