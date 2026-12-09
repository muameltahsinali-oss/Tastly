import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getCosting, getIngredients } from "@/server/finance/data";
import { CostingView } from "@/features/finance/costing-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").costing.title };
}

export default async function CostingPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton cards={3} rows={8} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { restaurant } = await requireRestaurant(locale);
  const [rows, ingredients] = await Promise.all([getCosting(restaurant.id), getIngredients(restaurant.id)]);
  return (
    <CostingView
      rows={rows}
      ingredients={ingredients.filter((i) => i.is_active).map((i) => ({ id: i.id, name_ar: i.name_ar, name_en: i.name_en, unit: i.unit, cost_per_unit: i.cost_per_unit }))}
      currency={restaurant.currency}
    />
  );
}
