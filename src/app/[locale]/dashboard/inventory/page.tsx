import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getIngredients, getStockMovements } from "@/server/finance/data";
import { InventoryView } from "@/features/finance/inventory-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").inventory.title };
}

export default async function InventoryPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton cards={2} rows={8} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { restaurant } = await requireRestaurant(locale);
  const [ingredients, movements] = await Promise.all([getIngredients(restaurant.id), getStockMovements(restaurant.id, 40)]);
  return <InventoryView ingredients={ingredients} movements={movements} currency={restaurant.currency} />;
}
