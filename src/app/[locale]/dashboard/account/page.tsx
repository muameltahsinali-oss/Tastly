import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { aiUsageToday } from "@/server/ai/service";
import { getOwnerMenu } from "@/server/menu/owner";
import { planLimits } from "@/lib/plans";
import { AccountView } from "@/features/settings/account-view";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").account.title };
}

export default async function AccountPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton rows={4} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { user, restaurant } = await requireRestaurant(locale);
  const [usage, menu] = await Promise.all([aiUsageToday(user.id), getOwnerMenu(restaurant.id)]);
  return (
    <AccountView
      name={user.name ?? ""}
      email={user.email}
      plan={restaurant.plan}
      limits={planLimits(restaurant.plan)}
      usage={usage}
      products={menu.products.length}
    />
  );
}
