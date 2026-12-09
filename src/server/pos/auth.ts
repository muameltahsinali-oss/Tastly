import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { signPosSession, verifyPosSession } from "@/lib/pos-crypto";
import type { Locale, RestaurantRow } from "@/lib/supabase/database.types";
import { getSessionUser } from "@/server/auth";

export const POS_COOKIE = "tastly_pos";
export const POS_SESSION_HOURS = 14;

export type PosRestaurant = Pick<
  RestaurantRow,
  "id" | "slug" | "name_ar" | "name_en" | "currency" | "default_locale" | "locales" | "owner_id" | "cashier_ordering"
>;
export type PosActor = { kind: "owner"; userId: string; name: string } | { kind: "staff"; staffId: string; name: string };
export type PosContext = { restaurant: PosRestaurant; actor: PosActor };

/** Key for signing cashier sessions, derived from the server secret (never sent to clients). */
function sessionSecret(): string {
  return createHmac("sha256", serverEnv().SUPABASE_SERVICE_ROLE_KEY).update("tastly-pos-session-v1").digest("base64url");
}

export function issuePosToken(staffId: string, restaurantId: string): { token: string; maxAge: number } {
  const maxAge = POS_SESSION_HOURS * 3600;
  return { token: signPosSession({ s: staffId, r: restaurantId, e: Math.floor(Date.now() / 1000) + maxAge }, sessionSecret()), maxAge };
}

const RESTAURANT_COLUMNS = "id, slug, name_ar, name_en, currency, default_locale, locales, owner_id, cashier_ordering";

export async function loadPosRestaurant(where: { slug: string } | { id: string }): Promise<PosRestaurant | null> {
  const q = supabaseAdmin().from("restaurants").select(RESTAURANT_COLUMNS);
  const { data } = await ("slug" in where ? q.eq("slug", where.slug.toLowerCase()) : q.eq("id", where.id)).maybeSingle();
  return (data as PosRestaurant | null) ?? null;
}

/**
 * Resolves who is operating the cashier for a restaurant: the signed-in owner, or a
 * cashier holding a valid signed POS session for this restaurant. Returns null otherwise.
 */
export async function getPosContext(where: { slug: string } | { id: string }): Promise<PosContext | null> {
  const restaurant = await loadPosRestaurant(where);
  if (!restaurant) return null;

  const user = await getSessionUser().catch(() => null);
  if (user && user.id === restaurant.owner_id) {
    return { restaurant, actor: { kind: "owner", userId: user.id, name: user.name ?? user.email ?? "" } };
  }

  const session = verifyPosSession((await cookies()).get(POS_COOKIE)?.value, sessionSecret());
  if (!session || session.r !== restaurant.id) return null;
  const { data: staff } = await supabaseAdmin()
    .from("staff")
    .select("id, name, is_active, restaurant_id")
    .eq("id", session.s)
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();
  if (!staff || !staff.is_active) return null;
  return { restaurant, actor: { kind: "staff", staffId: staff.id, name: staff.name } };
}

export function posLocale(restaurant: PosRestaurant, requested: string | undefined): Locale {
  return requested === "ar" || requested === "en" ? requested : restaurant.default_locale;
}
