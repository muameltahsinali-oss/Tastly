import Link from "next/link";
import { Suspense } from "react";
import { locale as rootLocale } from "next/root-params";
import { Lalezar } from "next/font/google";
import { Check, Mic } from "lucide-react";
import { Logo } from "@/components/brand";
import { LocaleSwitch } from "@/components/locale-switch";
import { I18nProvider } from "@/i18n/client";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { fmt } from "@/i18n/format";
import { PLAN_LIMITS } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { getDemoMenus } from "@/server/menu/demos";
import { HeroDemo } from "@/features/landing/hero-demo";
import { DemoMenuList } from "@/features/landing/demo-menus";
import { Kitchens } from "@/features/landing/kitchens";
import { MenuManagerScreen, VoiceReviewScreen } from "@/features/landing/product-screens";
import { Photo } from "@/features/landing/photo";
import { resolvePhoto } from "@/features/landing/photos";

/*
 * Warm & appetizing direction: saffron, pomegranate, charred-wood ink, sand and olive,
 * with Lalezar — the bold poster face of Iraqi restaurant signage — for headlines.
 * Photos come from public/landing/* (owner-provided); designed fallbacks until then.
 */
const lalezar = Lalezar({ weight: "400", subsets: ["arabic", "latin"], variable: "--font-lalezar", display: "swap" });
const display = { fontFamily: "var(--font-lalezar)" } as const;

function Cta({ href, children, tone = "pomegranate", className }: { href: string; children: React.ReactNode; tone?: "pomegranate" | "saffron" | "light"; className?: string }) {
  const tones = {
    pomegranate: "bg-[#b8322a] text-white hover:bg-[#9c2a23] focus-visible:outline-[#b8322a]",
    saffron: "bg-[#e8a33d] text-[#1d1410] hover:bg-[#f0b456] focus-visible:outline-white",
    light: "bg-white/12 text-white ring-1 ring-white/35 backdrop-blur hover:bg-white/20 focus-visible:outline-white",
  };
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-13 items-center justify-center rounded-full px-7 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
        tones[tone],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export default async function Landing() {
  const l = await rootLocale();
  const locale: Locale = isLocale(l) ? l : "ar";
  const m = getMessages(locale);
  const L = m.landing;
  const free = PLAN_LIMITS.free;
  const heroWords = locale === "ar" ? ["كباب", "مسگوف", "قوزي", "دولمة", "كاهي", "شاي", "تكة", "باچة"] : ["Kebab", "Masgouf", "Quzi", "Dolma", "Kahi", "Chai", "Tikka", "Pacha"];

  return (
    <I18nProvider locale={locale} messages={m}>
      <div className={cn("min-h-dvh bg-[#f6efe3] text-[#1d1410]", lalezar.variable)}>
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className="relative isolate overflow-hidden text-white">
          <Photo
            photo={resolvePhoto("hero", locale)}
            fallback="pomegranate"
            words={heroWords}
            priority
            sizes="100vw"
            className="absolute inset-0 -z-20"
          />
          <div
            className="absolute inset-0 -z-10 bg-gradient-to-l from-transparent via-[#1d1410]/55 to-[#1d1410]/90 rtl:bg-gradient-to-r"
            aria-hidden
          />
          <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-8">
            <span className="[&_span]:text-white">
              <Logo />
            </span>
            <nav className="flex items-center gap-1 sm:gap-3">
              <Suspense fallback={null}>
                <LocaleSwitch className="text-white/85 hover:bg-white/10 hover:text-white" />
              </Suspense>
              <Link href={`/${locale}/login`} className="hidden h-10 items-center px-3 text-sm font-medium text-white/85 hover:text-white sm:inline-flex">
                {L.nav.login}
              </Link>
              <Cta href={`/${locale}/signup`} tone="saffron" className="h-10 px-5 text-sm">
                {L.nav.signup}
              </Cta>
            </nav>
          </header>

          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-10 pb-20 sm:px-8 lg:grid-cols-[1fr_auto] lg:gap-24 lg:pt-16 lg:pb-28">
            <div className="max-w-2xl">
              <h1 className="text-5xl leading-[1.15] text-balance sm:text-7xl lg:text-[5.5rem]" style={display}>
                {L.heroTitle}
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-white/85 sm:text-xl">{L.heroBody}</p>
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Cta href={`/${locale}/signup`} tone="saffron">
                  {L.ctaPrimary}
                </Cta>
                <Cta href={`/${locale}/login`} tone="light">
                  {L.ctaSecondary}
                </Cta>
              </div>
            </div>
            <HeroDemo />
          </div>
        </section>

        <main>
          {/* ── Every kind of kitchen ─────────────────────────────── */}
          <section className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-32">
            <div className="max-w-2xl">
              <h2 className="text-4xl leading-tight sm:text-6xl" style={display}>
                {L.kitchensTitle}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-[#6d5d4f]">{L.kitchensBody}</p>
            </div>
            <div className="mt-16">
              <Suspense fallback={<Kitchens locale={locale} m={m} demos={[]} />}>
                <KitchensWithDemos locale={locale} />
              </Suspense>
            </div>
          </section>

          {/* ── The product, as it really looks ───────────────────── */}
          <section className="bg-[#fffaf2]">
            <div className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-32">
              <div className="max-w-2xl">
                <h2 className="text-4xl leading-tight sm:text-6xl" style={display}>
                  {L.productTitle}
                </h2>
                <p className="mt-5 text-lg leading-relaxed text-[#6d5d4f]">{L.productBody}</p>
              </div>
              <div className="mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
                <figure className="min-w-0">
                  <VoiceReviewScreen />
                  <figcaption className="mt-4 text-lg font-semibold">{L.screenImport}</figcaption>
                </figure>
                <figure className="min-w-0 lg:mt-24">
                  <MenuManagerScreen />
                  <figcaption className="mt-4 text-lg font-semibold">{L.screenMenu}</figcaption>
                </figure>
              </div>
              <p className="mt-8 text-sm text-[#8a7a6a]">{L.sampleNote}</p>
            </div>
          </section>

          {/* ── Voice becomes a menu ─────────────────────────────── */}
          <section className="bg-[#1d1410] text-white">
            <div className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-8 sm:py-28 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-4xl leading-tight sm:text-6xl" style={display}>
                  {L.voiceTitle}
                </h2>
                <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/70">{L.voiceBody}</p>
              </div>
              <figure>
                <blockquote className="flex gap-4 rounded-[28px] bg-[#2b1f18] p-7">
                  <span className="mt-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-[#e8a33d] text-[#1d1410]">
                    <Mic className="size-6" aria-hidden />
                  </span>
                  <p className="text-2xl leading-relaxed sm:text-3xl" style={display}>
                    «{L.voiceSample}»
                  </p>
                </blockquote>
                <table className="mt-4 w-full overflow-hidden rounded-[22px] bg-[#fffaf2] text-[#1d1410]">
                  <thead>
                    <tr className="text-sm text-[#8a7a6a]">
                      <th className="px-6 py-3 text-start font-medium">{L.voiceItem}</th>
                      <th className="px-6 py-3 text-end font-medium">{L.voicePrice}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {L.voiceRows.split(";").map((row) => {
                      const [name, price] = row.split("|");
                      return (
                        <tr key={name} className="border-t border-[#efe6d8]">
                          <td className="px-6 py-3.5 text-lg font-semibold">{name}</td>
                          <td className="px-6 py-3.5 text-end text-lg tabular text-[#b8322a]">{price}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <figcaption className="mt-3 text-sm text-white/60">{L.voiceFoot}</figcaption>
              </figure>
            </div>
          </section>

          {/* ── Three steps (a real sequence) ─────────────────────── */}
          <section className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-32">
            <h2 className="max-w-3xl text-4xl leading-tight sm:text-6xl" style={display}>
              {L.stepsTitle}
            </h2>
            <ol className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10">
              {L.steps.map((s, i) => (
                <li key={s.title}>
                  <span className="block text-8xl leading-none text-[#e8a33d]" style={display} aria-hidden>
                    {(i + 1).toLocaleString(locale === "ar" ? "ar-IQ" : "en-US")}
                  </span>
                  <h3 className="mt-4 text-2xl font-bold">{s.title}</h3>
                  <p className="mt-3 text-lg leading-relaxed text-[#6d5d4f]">{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* ── Analytics + the table ─────────────────────────────── */}
          <section className="mx-auto grid max-w-7xl gap-12 px-4 pb-24 sm:px-8 sm:pb-32 lg:grid-cols-2 lg:items-center">
            <Photo
              photo={resolvePhoto("table", locale)}
              fallback="olive"
              words={locale === "ar" ? ["امسح", "اختر", "اطلب"] : ["Scan", "Choose", "Order"]}
              sizes="(min-width:1024px) 50vw, 100vw"
              className="aspect-[5/4] rounded-[32px]"
            />
            <div>
              <h2 className="text-4xl leading-tight sm:text-5xl" style={display}>
                {L.insightsTitle}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-[#6d5d4f]">{L.insightsBody}</p>
              <ul className="mt-8 flex flex-col gap-4">
                {L.insightsPoints.split(";").map((p) => (
                  <li key={p} className="flex items-start gap-3 text-lg font-medium">
                    <span className="mt-2 size-2.5 shrink-0 rounded-full bg-[#b8322a]" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ── Real demo menus (shown only when they exist) ──────── */}
          <Suspense fallback={null}>
            <DemoSection title={L.demosTitle} body={L.demosBody} />
          </Suspense>

          {/* ── Pricing ───────────────────────────────────────────── */}
          <section className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-32">
            <h2 className="text-4xl leading-tight sm:text-6xl" style={display}>
              {L.pricingTitle}
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-[1.5fr_1fr]">
              <div className="rounded-[32px] bg-[#fffaf2] p-8 shadow-[0_1px_0_#e9dcc8,0_20px_50px_-30px_rgb(29_20_16/0.35)] sm:p-10">
                <p className="text-3xl" style={display}>
                  {L.pricingFree}
                </p>
                <ul className="mt-6 grid gap-3.5 sm:grid-cols-2">
                  {fmt(L.pricingFreeItems, { products: free.products, ai: free.aiRequestsPerDay })
                    .split(";")
                    .map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-lg">
                        <Check className="mt-1 size-5 shrink-0 text-[#5b6a2c]" aria-hidden />
                        {item}
                      </li>
                    ))}
                </ul>
                <Cta href={`/${locale}/signup`} className="mt-10">
                  {L.ctaPrimary}
                </Cta>
              </div>
              <div className="rounded-[32px] border-2 border-dashed border-[#d9c8ae] p-8 sm:p-10">
                <p className="text-3xl text-[#8a7a6a]" style={display}>
                  {L.pricingPaid}
                </p>
                <p className="mt-4 text-lg leading-relaxed text-[#6d5d4f]">{L.pricingPaidBody}</p>
              </div>
            </div>
          </section>

          {/* ── FAQ ───────────────────────────────────────────────── */}
          <section className="mx-auto max-w-3xl px-4 pb-28 sm:px-8">
            <h2 className="text-4xl sm:text-5xl" style={display}>
              {L.faqTitle}
            </h2>
            <div className="mt-10 divide-y divide-[#e3d5bf] border-y border-[#e3d5bf]">
              {L.faq.map((f) => (
                <details key={f.q} className="group py-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-xl font-bold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#1d1410] text-xl leading-none text-white transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-lg leading-relaxed text-[#6d5d4f]">{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* ── Final call to action ──────────────────────────────── */}
          <section className="bg-[#b8322a] text-white">
            <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-4 py-20 sm:px-8 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-4xl leading-tight sm:text-6xl" style={display}>
                  {L.finalTitle}
                </h2>
                <p className="mt-3 text-xl text-white/85">{L.finalBody}</p>
              </div>
              <Cta href={`/${locale}/signup`} tone="saffron" className="shrink-0">
                {L.ctaPrimary}
              </Cta>
            </div>
          </section>
        </main>

        <footer className="bg-[#1d1410] text-white/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-10 text-sm sm:px-8">
            <span className="[&_span]:text-white">
              <Logo />
            </span>
            <p>{L.footer}</p>
          </div>
        </footer>
      </div>
    </I18nProvider>
  );
}

async function KitchensWithDemos({ locale }: { locale: Locale }) {
  const demos = await getDemoMenus();
  return <Kitchens locale={locale} m={getMessages(locale)} demos={demos} />;
}

async function DemoSection({ title, body }: { title: string; body: string }) {
  const menus = await getDemoMenus();
  if (!menus.length) return null;
  return (
    <section className="bg-[#e8a33d]">
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-8 sm:py-28">
        <h2 className="max-w-3xl text-4xl leading-tight sm:text-6xl" style={display}>
          {title}
        </h2>
        <p className="mt-4 max-w-xl text-lg text-[#1d1410]/75">{body}</p>
        <div className="mt-14">
          <DemoMenuList menus={menus} />
        </div>
      </div>
    </section>
  );
}
