import Link from "next/link";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { Mic, QrCode, ScanText } from "lucide-react";
import { Logo } from "@/components/brand";
import { LocaleSwitch } from "@/components/locale-switch";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";

export default async function AuthLayout({ children }: LayoutProps<"/[locale]">) {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  const m = getMessages(locale);
  return (
    <I18nProvider locale={locale} messages={m}>
      <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex flex-col px-4 py-6 sm:px-10">
          <header className="flex items-center justify-between">
            <Link href={`/${locale}`} aria-label="Tastly">
              <Logo />
            </Link>
            <Suspense fallback={null}>
              <LocaleSwitch />
            </Suspense>
          </header>
          <main className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-sm">{children}</div>
          </main>
        </div>
        <aside className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-end">
          <div
            aria-hidden
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
              backgroundSize: "22px 22px",
            }}
          />
          <div className="relative max-w-md">
            <p className="text-3xl leading-tight font-semibold">{m.landing.heroTitle}</p>
            <ul className="mt-8 space-y-4 text-white/80">
              <li className="flex items-start gap-3">
                <Mic className="mt-0.5 size-5 shrink-0 text-[#f2a37f]" aria-hidden />
                <span>{m.landing.features.voiceBody}</span>
              </li>
              <li className="flex items-start gap-3">
                <ScanText className="mt-0.5 size-5 shrink-0 text-[#f2a37f]" aria-hidden />
                <span>{m.landing.features.photoBody}</span>
              </li>
              <li className="flex items-start gap-3">
                <QrCode className="mt-0.5 size-5 shrink-0 text-[#f2a37f]" aria-hidden />
                <span>{m.landing.features.templatesBody}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </I18nProvider>
  );
}
