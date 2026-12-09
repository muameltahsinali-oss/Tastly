import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { localDate, startOfLocalDay } from "@/lib/analytics";
import { isValidSlug } from "@/lib/slug";
import { pick } from "@/lib/utils";
import { getPosContext, loadPosRestaurant } from "@/server/pos/auth";
import { listPosOrders } from "@/server/orders/service";
import { loadMenu } from "@/server/menu/public";
import { PosApp } from "@/features/pos/pos-app";
import { PosLogin } from "@/features/pos/pos-login";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").pos.title, robots: { index: false, follow: false } };
}

/** Cashier screen. Owner (signed in) or a cashier with a PIN session for this restaurant. */
export default async function PosPage({ params }: PageProps<"/[locale]/pos/[slug]">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <Suspense fallback={<PosSkeleton />}>
        <Content locale={locale} params={params} />
      </Suspense>
    </I18nProvider>
  );
}

async function Content({ locale, params }: { locale: Locale; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isValidSlug(slug.toLowerCase())) notFound();
  const ctx = await getPosContext({ slug });
  if (!ctx) {
    const restaurant = await loadPosRestaurant({ slug });
    if (!restaurant) notFound();
    const { data: staff } = await supabaseAdmin()
      .from("staff")
      .select("id, name")
      .eq("restaurant_id", restaurant.id)
      .eq("is_active", true)
      .order("name");
    return <PosLogin slug={restaurant.slug} restaurantName={pick(locale, restaurant.name_ar, restaurant.name_en)} staff={staff ?? []} />;
  }

  const tz = serverEnv().ANALYTICS_TIMEZONE;
  const since = startOfLocalDay(localDate(new Date(), tz), tz).toISOString();
  const [menu, orders] = await Promise.all([
    loadMenu(supabaseAdmin(), { id: ctx.restaurant.id }, { ignorePublished: true }),
    listPosOrders(ctx.restaurant.id, since),
  ]);
  const r = ctx.restaurant;
  return (
    <PosApp
      restaurant={{ id: r.id, slug: r.slug, name: pick(locale, r.name_ar, r.name_en), currency: r.currency }}
      actor={{ kind: ctx.actor.kind, name: ctx.actor.name }}
      categories={menu?.categories ?? []}
      initialOrders={orders}
    />
  );
}

function PosSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-paper">
      <div className="bg-ember h-16" />
      <div className="grid flex-1 gap-4 p-5 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="animate-pulse rounded-[20px] bg-sunken" />
        ))}
      </div>
    </div>
  );
}
