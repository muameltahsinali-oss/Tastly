import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { requireRestaurant } from "@/server/auth";
import { getOwnerMenu } from "@/server/menu/owner";
import { getDashboard } from "@/server/analytics/report";
import { pick } from "@/lib/utils";
import { Overview } from "@/features/dashboard/overview";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export default async function DashboardHome() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={<PageSkeleton cards={4} rows={4} />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const { user, restaurant } = await requireRestaurant(locale);
  const [menu, data] = await Promise.all([getOwnerMenu(restaurant.id), getDashboard(restaurant, { range: "d7" }, locale)]);
  const base = `/${locale}/dashboard`;
  const p = menu.products;
  const bilingual = restaurant.locales.length > 1;
  const checklist = [
    { key: "products" as const, done: p.length >= 5, href: `${base}/menu` },
    { key: "photos" as const, done: p.length > 0 && p.filter((x) => x.image_path).length / p.length >= 0.5, href: `${base}/menu` },
    ...(bilingual ? [{ key: "translations" as const, done: p.length > 0 && p.every((x) => x.name_ar && x.name_en), href: `${base}/menu` }] : []),
    { key: "logo" as const, done: Boolean(restaurant.logo_path), href: `${base}/settings` },
    { key: "publish" as const, done: restaurant.is_published, href: `${base}/share` },
    { key: "share" as const, done: data.kpis.qrShare !== null && data.kpis.qrShare > 0, href: `${base}/share` },
  ];
  return (
    <Overview
      name={user.name ?? user.email ?? ""}
      restaurantName={pick(locale, restaurant.name_ar, restaurant.name_en)}
      published={restaurant.is_published}
      counts={{ products: p.length, categories: menu.categories.length }}
      checklist={checklist}
      data={data}
    />
  );
}
