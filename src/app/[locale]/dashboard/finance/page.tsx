import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getFinanceSummary, getIngredients } from "@/server/finance/data";
import { FinanceView } from "@/features/finance/finance-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").finance.title };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function FinancePage({ searchParams }: PageProps<"/[locale]/dashboard/finance">) {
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
  const { restaurant } = await requireRestaurant(locale);
  const [data, ingredients] = await Promise.all([
    getFinanceSummary(restaurant, { range: one(sp.range), from: one(sp.from), to: one(sp.to) }),
    getIngredients(restaurant.id),
  ]);
  const lowStock = ingredients.filter((i) => i.low).map((i) => ({ id: i.id, name_ar: i.name_ar, name_en: i.name_en, stock_qty: i.stock_qty, unit: i.unit }));
  return <FinanceView data={data} currency={restaurant.currency} lowStock={lowStock} />;
}
