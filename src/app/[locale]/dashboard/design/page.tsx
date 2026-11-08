import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { loadMenu } from "@/server/menu/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sampleMenu } from "@/features/templates/sample-menu";
import { DesignStudio } from "@/features/design/design-studio";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").design.title };
}

export default async function DesignPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { restaurant } = await requireRestaurant(locale);
  const own = await loadMenu(await createSupabaseServerClient(), { id: restaurant.id }, { ignorePublished: true });
  const hasProducts = Boolean(own?.categories.some((c) => c.products.length));
  const menu = own && hasProducts ? own : sampleMenu({ ...(own?.restaurant ?? {}), template: restaurant.template });
  return <DesignStudio menu={menu} isSample={!hasProducts} />;
}
