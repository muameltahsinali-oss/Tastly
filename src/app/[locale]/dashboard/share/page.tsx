import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { pick } from "@/lib/utils";
import { ShareCenter } from "@/features/share/share-center";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").share.title };
}

export default async function SharePage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={3} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { restaurant } = await requireRestaurant(locale);
  return (
    <ShareCenter
      slug={restaurant.slug}
      name={pick(locale, restaurant.name_ar, restaurant.name_en)}
      defaultLocale={restaurant.default_locale}
      locales={restaurant.locales}
      published={restaurant.is_published}
    />
  );
}
