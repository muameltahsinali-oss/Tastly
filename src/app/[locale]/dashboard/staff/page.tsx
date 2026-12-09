import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getStaff } from "@/server/finance/data";
import { publicSiteUrl } from "@/lib/site";
import { StaffView } from "@/features/finance/staff-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").staff.title };
}

export default async function StaffPage() {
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
  const staff = await getStaff(restaurant.id);
  return (
    <StaffView
      staff={staff}
      cashierOrdering={restaurant.cashier_ordering}
      cashierUrl={`${publicSiteUrl()}/${locale}/pos/${restaurant.slug}`}
    />
  );
}
