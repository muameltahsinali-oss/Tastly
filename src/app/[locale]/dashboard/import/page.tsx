import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { getOwnerMenu } from "@/server/menu/owner";
import { isAiConfigured } from "@/lib/env";
import { PageHeader } from "@/components/ui/display";
import { ImportPage } from "@/features/import/import-page";
import { PageSkeleton } from "@/features/dashboard/page-skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").import.title };
}

export default async function Page({ searchParams }: PageProps<"/[locale]/dashboard/import">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  const m = getMessages(locale);
  return (
    <div>
      <PageHeader title={m.import.title} description={m.import.subtitle} />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <Content locale={locale} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { restaurant } = await requireRestaurant(locale);
  const menu = await getOwnerMenu(restaurant.id);
  return (
    <ImportPage
      categories={menu.categories.map((c) => ({ id: c.id, name_ar: c.name_ar, name_en: c.name_en }))}
      currency={restaurant.currency}
      aiConfigured={isAiConfigured()}
      defaultTab={sp.tab === "image" ? "image" : "voice"}
    />
  );
}
