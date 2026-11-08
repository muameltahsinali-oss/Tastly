import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { planLimits } from "@/lib/plans";
import { pick } from "@/lib/utils";
import type { RestaurantRow } from "@/lib/supabase/database.types";
import {
  buildDashboard,
  previousRange,
  rangeToInstants,
  reportSchema,
  resolveRange,
  type Dashboard,
  type DateRange,
  type RawReport,
} from "@/lib/analytics";
import { getOwnerMenu } from "@/server/menu/owner";

async function fetchReport(restaurantId: string, range: DateRange, tz: string): Promise<RawReport> {
  const supabase = await createSupabaseServerClient();
  const { from, to } = rangeToInstants(range, tz);
  const { data, error } = await supabase.rpc("analytics_report", { p_restaurant_id: restaurantId, p_from: from, p_to: to, p_tz: tz });
  if (error) throw new Error(`analytics_report failed: ${error.message}`);
  return reportSchema.parse(data ?? {});
}

/** Dashboard data for the signed-in owner. RLS (security invoker) scopes rows to the owner. */
export async function getDashboard(
  restaurant: RestaurantRow,
  input: { range?: string | null; from?: string | null; to?: string | null },
  locale: "ar" | "en" = restaurant.default_locale,
): Promise<Dashboard> {
  const tz = serverEnv().ANALYTICS_TIMEZONE;
  const range = resolveRange(input, new Date(), tz, planLimits(restaurant.plan).analyticsDays);
  const [current, previous, menu] = await Promise.all([
    fetchReport(restaurant.id, range, tz),
    fetchReport(restaurant.id, previousRange(range), tz),
    getOwnerMenu(restaurant.id),
  ]);
  return buildDashboard({
    range,
    current,
    previous,
    products: menu.products.map((p) => ({
      id: p.id,
      name: pick(locale, p.name_ar, p.name_en),
      category_id: p.category_id,
      is_available: p.is_available,
      has_image: Boolean(p.image_path),
      has_description: Boolean(p.description_ar || p.description_en),
    })),
    categories: menu.categories.map((c) => ({ id: c.id, name: pick(locale, c.name_ar, c.name_en) })),
  });
}

export function analyticsTimezone() {
  return serverEnv().ANALYTICS_TIMEZONE;
}
