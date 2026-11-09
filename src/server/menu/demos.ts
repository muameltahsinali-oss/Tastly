import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { BusinessType, Locale, MenuTemplate } from "@/lib/supabase/database.types";

export type DemoMenu = {
  slug: string;
  name_ar: string | null;
  name_en: string | null;
  template: MenuTemplate;
  business_type: BusinessType;
  default_locale: Locale;
};

/**
 * Published demo menus (slugs starting with "demo-", created by `npm run db:seed-demo`).
 * Returns [] when none exist or Supabase isn't configured, so the landing page simply
 * hides the section instead of showing anything fake.
 */
export async function getDemoMenus(): Promise<DemoMenu[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("demo-menus");
  try {
    const { data, error } = await supabaseAdmin()
      .from("restaurants")
      .select("slug, name_ar, name_en, template, business_type, default_locale")
      .like("slug", "demo-%")
      .eq("is_published", true)
      .order("created_at")
      .limit(8);
    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
}
