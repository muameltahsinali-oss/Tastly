import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { analyticsTimezone, getDashboard } from "@/server/analytics/report";
import { AnalyticsView } from "@/features/analytics/analytics-view";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").analytics.title };
}

export default async function AnalyticsPage({ searchParams }: PageProps<"/[locale]/dashboard/analytics">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={6} />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const { restaurant } = await requireRestaurant(locale);
  const data = await getDashboard(restaurant, { range: one(sp.range), from: one(sp.from), to: one(sp.to) }, locale);
  return <AnalyticsView data={data} timezone={analyticsTimezone()} />;
}
