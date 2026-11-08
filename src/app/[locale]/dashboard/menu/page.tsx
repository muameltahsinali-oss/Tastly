import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { getOwnerMenu } from "@/server/menu/owner";
import { isAiConfigured } from "@/lib/env";
import { MenuManager } from "@/features/menu/menu-manager";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").menu.title };
}

export default async function MenuPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { restaurant } = await requireRestaurant(locale);
  const menu = await getOwnerMenu(restaurant.id);
  return (
    <MenuManager
      menu={menu}
      currency={restaurant.currency}
      slug={restaurant.slug}
      locales={restaurant.locales}
      aiConfigured={isAiConfigured()}
    />
  );
}
