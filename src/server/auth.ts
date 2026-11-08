import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { RestaurantRow } from "@/lib/supabase/database.types";
import type { Locale } from "@/i18n/config";

/**
 * Data Access Layer. Every server action, route handler and protected page resolves
 * the user through these helpers — never from client-supplied ids.
 */

export type SessionUser = { id: string; email: string | null; name: string | null };

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const claims = data.claims as { sub: string; email?: string; user_metadata?: { full_name?: string } };
  return {
    id: claims.sub,
    email: claims.email ?? null,
    name: claims.user_metadata?.full_name ?? null,
  };
});

export async function requireUser(locale: Locale): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/login`);
  return user;
}

/** The signed-in user's restaurant (RLS guarantees ownership). */
export const getMyRestaurant = cache(async (): Promise<RestaurantRow | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load restaurant: ${error.message}`);
  return data;
});

/** For dashboard pages: requires a user with a completed onboarding. */
export async function requireRestaurant(locale: Locale): Promise<{ user: SessionUser; restaurant: RestaurantRow }> {
  const user = await requireUser(locale);
  const restaurant = await getMyRestaurant();
  if (!restaurant || !restaurant.onboarding_completed_at) redirect(`/${locale}/onboarding`);
  return { user, restaurant };
}

export class AuthError extends Error {
  constructor(public code: "unauthorized" | "forbidden" | "no_restaurant") {
    super(code);
  }
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertRestaurant(): Promise<{ user: SessionUser; restaurant: RestaurantRow }> {
  const user = await getSessionUser();
  if (!user) throw new AuthError("unauthorized");
  const restaurant = await getMyRestaurant();
  if (!restaurant) throw new AuthError("no_restaurant");
  return { user, restaurant };
}
