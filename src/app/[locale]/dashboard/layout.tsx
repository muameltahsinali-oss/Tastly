import type { Metadata } from "next";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { requireRestaurant } from "@/server/auth";
import { pick } from "@/lib/utils";
import { DashboardShell } from "@/features/dashboard/shell";
import { Skeleton } from "@/components/ui/display";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: LayoutProps<"/[locale]/dashboard">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <Suspense fallback={<ShellSkeleton />}>
        <AuthedShell locale={locale}>{children}</AuthedShell>
      </Suspense>
    </I18nProvider>
  );
}

async function AuthedShell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const { user, restaurant } = await requireRestaurant(locale);
  return (
    <DashboardShell
      restaurantName={pick(locale, restaurant.name_ar, restaurant.name_en)}
      slug={restaurant.slug}
      published={restaurant.is_published}
      userName={user.name ?? user.email ?? ""}
      userEmail={user.email}
    >
      {children}
    </DashboardShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="hidden border-e border-line bg-surface p-5 lg:block">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="mt-6 h-16 w-full" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="mt-3 h-8 w-full" />
        ))}
      </div>
      <div className="p-6 lg:p-10">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-3 h-4 w-80 max-w-full" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    </div>
  );
}
