import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";
import { getExpenses } from "@/server/finance/data";
import { serverEnv } from "@/lib/env";
import { localDate } from "@/lib/analytics";
import { ExpensesView } from "@/features/finance/expenses-view";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").expenses.title };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function ExpensesPage({ searchParams }: PageProps<"/[locale]/dashboard/expenses">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton cards={1} rows={6} />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const today = localDate(new Date(), serverEnv().ANALYTICS_TIMEZONE);
  const requested = one(sp.month);
  const month = requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) ? requested : today.slice(0, 7);
  const { restaurant } = await requireRestaurant(locale);
  const expenses = await getExpenses(restaurant.id, month);
  return <ExpensesView expenses={expenses} month={month} today={today} currency={restaurant.currency} />;
}
