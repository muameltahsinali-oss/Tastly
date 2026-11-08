import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { getMyRestaurant, requireUser } from "@/server/auth";
import { getOwnerMenu } from "@/server/menu/owner";
import { loadMenu } from "@/server/menu/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/site";
import { isAiConfigured } from "@/lib/env";
import { sampleMenu } from "@/features/templates/sample-menu";
import { OnboardingWizard } from "@/features/onboarding/wizard";
import { Skeleton } from "@/components/ui/display";

export async function generateMetadata(): Promise<Metadata> {
  const l = await rootLocale();
  return { title: getMessages(isLocale(l) ? l : "ar").onboarding.title, robots: { index: false } };
}

export default async function OnboardingPage() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <Suspense fallback={<WizardSkeleton />}>
        <Onboarding locale={locale} />
      </Suspense>
    </I18nProvider>
  );
}

async function Onboarding({ locale }: { locale: Locale }) {
  await requireUser(locale);
  const restaurant = await getMyRestaurant();
  if (restaurant?.onboarding_completed_at) redirect(`/${locale}/dashboard`);

  let productCount = 0;
  let categories: { id: string; name_ar: string | null; name_en: string | null }[] = [];
  let previewMenu = sampleMenu();
  if (restaurant) {
    const owner = await getOwnerMenu(restaurant.id);
    productCount = owner.products.length;
    categories = owner.categories.map((c) => ({ id: c.id, name_ar: c.name_ar, name_en: c.name_en }));
    const own = await loadMenu(await createSupabaseServerClient(), { id: restaurant.id }, { ignorePublished: true });
    // Preview with the owner's real data once they have products; otherwise a clearly
    // illustrative sample carrying their own name/logo.
    previewMenu =
      own && productCount > 0
        ? own
        : sampleMenu({
            name_ar: restaurant.name_ar ?? restaurant.name_en,
            name_en: restaurant.name_en ?? restaurant.name_ar,
            logo_url: mediaUrl(restaurant.logo_path),
            cover_url: mediaUrl(restaurant.cover_path),
            currency: restaurant.currency,
            locales: restaurant.locales,
          });
  }

  return (
    <OnboardingWizard
      restaurant={restaurant ? { ...restaurant, logo_url: mediaUrl(restaurant.logo_path), cover_url: mediaUrl(restaurant.cover_path) } : null}
      productCount={productCount}
      categories={categories}
      previewMenu={previewMenu}
      aiConfigured={isAiConfigured()}
    />
  );
}

function WizardSkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Skeleton className="h-7 w-28" />
      <div className="mt-6 grid grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-1.5" />
        ))}
      </div>
      <Skeleton className="mt-8 h-8 w-64" />
      <Skeleton className="mt-6 h-96 w-full" />
    </div>
  );
}
