import Link from "next/link";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { BarChart3, LayoutTemplate, Mic, ScanText } from "lucide-react";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { LocaleSwitch } from "@/components/locale-switch";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { TEMPLATES } from "@/features/templates/catalog";

export default async function Landing() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  const m = getMessages(locale);
  const features = [
    { icon: Mic, title: m.landing.features.voiceTitle, body: m.landing.features.voiceBody },
    { icon: ScanText, title: m.landing.features.photoTitle, body: m.landing.features.photoBody },
    { icon: LayoutTemplate, title: m.landing.features.templatesTitle, body: m.landing.features.templatesBody },
    { icon: BarChart3, title: m.landing.features.analyticsTitle, body: m.landing.features.analyticsBody },
  ];
  return (
    <I18nProvider locale={locale} messages={m}>
      <div className="min-h-dvh">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2">
            <Suspense fallback={null}>
              <LocaleSwitch />
            </Suspense>
            <Button asChild variant="ghost" className="max-sm:hidden">
              <Link href={`/${locale}/login`}>{m.landing.nav.login}</Link>
            </Button>
            <Button asChild>
              <Link href={`/${locale}/signup`}>{m.landing.nav.signup}</Link>
            </Button>
          </nav>
        </header>

        <main>
          <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
            <div>
              <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                {m.landing.heroTitle}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">{m.landing.heroBody}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href={`/${locale}/signup`}>{m.landing.ctaPrimary}</Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href={`/${locale}/login`}>{m.landing.ctaSecondary}</Link>
                </Button>
              </div>
            </div>
            <TemplateFan locale={locale} names={m.design.templateNames} />
          </section>

          <section className="border-t border-line bg-surface">
            <div className="mx-auto grid max-w-6xl gap-px overflow-hidden px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, body }) => (
                <div key={title} className="p-5">
                  <Icon className="size-6 text-brand" aria-hidden />
                  <h2 className="mt-4 font-semibold">{title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
                </div>
              ))}
            </div>
          </section>
        </main>
        <footer className="border-t border-line px-4 py-8 text-center text-sm text-muted">{m.landing.footer}</footer>
      </div>
    </I18nProvider>
  );
}

/** Abstract phone silhouettes in each template's palette (no screenshots, no fake data). */
function TemplateFan({ locale, names }: { locale: Locale; names: Record<string, string> }) {
  return (
    <div className="relative mx-auto flex h-[420px] w-full max-w-md items-center justify-center overflow-hidden lg:overflow-visible" aria-hidden>
      {TEMPLATES.map((t, i) => {
        const [bg, accent, line] = t.swatch;
        const rotate = (i - 1.5) * 7 * (locale === "ar" ? -1 : 1);
        const offset = (i - 1.5) * 64 * (locale === "ar" ? -1 : 1);
        return (
          <div
            key={t.id}
            className="absolute h-[360px] w-[180px] rounded-[28px] border border-black/10 p-3 shadow-lg"
            style={{ background: bg, transform: `translateX(${offset}px) rotate(${rotate}deg)`, zIndex: i }}
          >
            <div className="h-16 rounded-2xl" style={{ background: accent, opacity: 0.9 }} />
            <div className="mt-3 h-2.5 w-3/4 rounded-full" style={{ background: accent }} />
            <div className="mt-2 h-2 w-1/2 rounded-full" style={{ background: line }} />
            {[0, 1, 2, 3].map((r) => (
              <div key={r} className="mt-4 flex items-center gap-2">
                <div className="size-9 rounded-lg" style={{ background: line }} />
                <div className="flex-1">
                  <div className="h-2 w-4/5 rounded-full" style={{ background: accent, opacity: 0.7 }} />
                  <div className="mt-1.5 h-1.5 w-1/2 rounded-full" style={{ background: line }} />
                </div>
              </div>
            ))}
            <p className="absolute inset-x-0 bottom-3 text-center text-[11px] font-medium" style={{ color: accent }}>
              {names[t.id]}
            </p>
          </div>
        );
      })}
    </div>
  );
}
