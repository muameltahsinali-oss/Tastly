import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { getDashboard } from "@/server/analytics/report";
import { listInsights } from "@/server/analytics/insights";
import { isAiConfigured } from "@/lib/env";
import { InsightsView } from "@/features/analytics/insights-view";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").insights.title };
}

export default async function InsightsPage({ searchParams }: PageProps<"/[locale]/dashboard/insights">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  const { restaurant } = await requireRestaurant(locale);
  const [dashboard, history] = await Promise.all([
    getDashboard(restaurant, { range: one(sp.range) ?? "d30", from: one(sp.from), to: one(sp.to) }, locale),
    listInsights(restaurant.id),
  ]);
  return (
    <InsightsView range={dashboard.range} menuViews={dashboard.kpis.menuViews.current} history={history} aiConfigured={isAiConfigured()} />
  );
}
