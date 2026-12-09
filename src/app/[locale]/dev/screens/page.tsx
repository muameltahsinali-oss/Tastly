import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { I18nProvider } from "@/i18n/client";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { DevScreens } from "./screens";

/** Development-only: cashier + finance screens with mock data. ?s=pos|login|finance|orders|expenses|inventory|costing|staff */
export default async function DevScreensPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "ar";
  return (
    <I18nProvider locale={locale} messages={getMessages(locale)}>
      <Suspense fallback={null}>
        <DevScreens locale={locale} />
      </Suspense>
    </I18nProvider>
  );
}
