import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getOrderHistory } from "@/server/finance/data";
import { OrdersView } from "@/features/finance/orders-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").ordersPage.title };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

const PAGE_SIZE = 30;

export default async function OrdersPage({ searchParams }: PageProps<"/[locale]/dashboard/orders">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={8} />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const page = Math.max(0, Math.min(10_000, Number.parseInt(one(sp.page) ?? "0", 10) || 0));
  const { restaurant } = await requireRestaurant(locale);
  const { orders, total } = await getOrderHistory(restaurant.id, page, PAGE_SIZE);
  return <OrdersView orders={orders} total={total} page={page} pageSize={PAGE_SIZE} currency={restaurant.currency} slug={restaurant.slug} />;
}
