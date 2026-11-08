"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, ExternalLink, ImageUp, Keyboard, Mic, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Alert, Card } from "@/components/ui/display";
import { Field, Select } from "@/components/ui/form";
import { QrCode } from "@/components/qr-code";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/utils";
import { CURRENCIES } from "@/lib/money";
import { menuUrl } from "@/lib/site";
import type { MenuTemplate, RestaurantRow } from "@/lib/supabase/database.types";
import type { PublicMenu } from "@/features/public-menu/types";
import { ProfileForm } from "@/features/restaurant/profile-form";
import { TemplatePicker, TemplateThumb } from "@/features/design/template-picker";
import { ImportPanel } from "@/features/import/import-panel";
import { QuickAdd } from "./quick-add";
import {
  saveDesignAction,
  saveRestaurantLocalesAction,
  setOnboardingStepAction,
  completeOnboardingAction,
  setPublishedAction,
} from "@/server/actions/restaurant";

type Props = {
  restaurant: (RestaurantRow & { logo_url: string | null; cover_url: string | null }) | null;
  productCount: number;
  categories: { id: string; name_ar: string | null; name_en: string | null }[];
  previewMenu: PublicMenu;
  aiConfigured: boolean;
};

const STEPS = ["business", "language", "template", "products", "publish"] as const;

export function OnboardingWizard({ restaurant, productCount, categories, previewMenu, aiConfigured }: Props) {
  const { locale, messages: m } = useI18n();
  const o = m.onboarding;
  const router = useRouter();
  const [step, setStep] = useState(Math.min(restaurant?.onboarding_step ?? 1, 5));
  const [pending, start] = useTransition();

  // Step 2 state
  const [locales, setLocales] = useState<("ar" | "en")[]>(restaurant?.locales ?? ["ar", "en"]);
  const [defaultLocale, setDefaultLocale] = useState<"ar" | "en">(restaurant?.default_locale ?? locale);
  const [currency, setCurrency] = useState(restaurant?.currency ?? "IQD");
  // Step 3 state
  const [template, setTemplate] = useState<MenuTemplate>(restaurant?.template ?? "editorial");
  // Step 4 state
  const [mode, setMode] = useState<"manual" | "image" | "voice" | null>(null);
  const [published, setPublished] = useState(Boolean(restaurant?.is_published));

  const preview = useMemo<PublicMenu>(
    () => ({ ...previewMenu, restaurant: { ...previewMenu.restaurant, template } }),
    [previewMenu, template],
  );

  const go = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const persist = (fn: () => Promise<{ ok: boolean; error?: string }>, next: number) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(errorText(m, r.error));
      go(next);
      router.refresh();
    });

  const url = restaurant ? menuUrl(restaurant.slug, restaurant.default_locale) : "";

  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Logo />
        <p className="text-sm text-muted">{fmt(o.stepOf, { step, total: 5 })}</p>
      </header>

      <ol className="mt-6 grid grid-cols-5 gap-1.5" aria-label={o.title}>
        {STEPS.map((s, i) => {
          const n = i + 1;
          const reachable = restaurant ? n <= Math.max(restaurant.onboarding_step, step) : n === 1;
          return (
            <li key={s}>
              <button
                type="button"
                disabled={!reachable || pending}
                onClick={() => go(n)}
                aria-current={step === n ? "step" : undefined}
                className="group flex w-full flex-col gap-1.5 text-start disabled:cursor-default"
              >
                <span className={cn("h-1.5 rounded-full transition-colors", n < step ? "bg-brand" : n === step ? "bg-brand/60" : "bg-line")} />
                <span className={cn("hidden text-xs font-medium sm:block", n === step ? "text-ink" : "text-muted")}>{o.steps[s]}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <main className="mt-8 flex-1 pb-16">
        {step === 1 ? (
          <section className="animate-slide-up">
            <h1 className="text-2xl font-semibold tracking-tight">{o.business.heading}</h1>
            <Card className="mt-6 p-5 sm:p-6">
              <ProfileForm
                initial={restaurant}
                variant="onboarding"
                submitLabel={m.common.next}
                onSaved={() => {
                  go(2);
                  router.refresh();
                }}
              />
            </Card>
          </section>
        ) : null}

        {step === 2 && restaurant ? (
          <section className="animate-slide-up">
            <h1 className="text-2xl font-semibold tracking-tight">{o.language.heading}</h1>
            <Card className="mt-6 flex flex-col gap-6 p-5 sm:p-6">
              <fieldset>
                <legend className="text-sm font-medium">{o.language.menuLanguages}</legend>
                <p className="mt-0.5 text-xs text-muted">{o.language.bilingualHint}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(["ar", "en"] as const).map((l) => {
                    const on = locales.includes(l);
                    return (
                      <label
                        key={l}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3",
                          on ? "border-brand bg-brand-soft/40" : "border-line",
                        )}
                      >
                        <span className="font-medium">{l === "ar" ? "العربية" : "English"}</span>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={(e) => {
                            const next = e.target.checked ? Array.from(new Set([...locales, l])) : locales.filter((x) => x !== l);
                            if (!next.length) return;
                            setLocales(next);
                            if (!next.includes(defaultLocale)) setDefaultLocale(next[0]);
                          }}
                          className="size-4 accent-[var(--color-brand)]"
                        />
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={o.language.defaultLanguage}>
                  {(id) => (
                    <Select id={id} value={defaultLocale} onChange={(e) => setDefaultLocale(e.target.value as "ar" | "en")}>
                      {locales.map((l) => (
                        <option key={l} value={l}>
                          {l === "ar" ? "العربية" : "English"}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label={o.language.currency}>
                  {(id) => (
                    <Select id={id} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {locale === "ar" ? c.symbolAr : c.symbolEn}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            </Card>
            <Nav
              onBack={() => go(1)}
              onNext={() => persist(() => saveRestaurantLocalesAction({ locales, default_locale: defaultLocale, currency, onboarding: true }), 3)}
              pending={pending}
            />
          </section>
        ) : null}

        {step === 3 && restaurant ? (
          <section className="animate-slide-up">
            <h1 className="text-2xl font-semibold tracking-tight">{o.template.heading}</h1>
            <p className="mt-1 text-sm text-muted">{o.template.body}</p>
            <div className="mt-6">
              <TemplatePicker value={template} onChange={setTemplate} menu={preview} />
            </div>
            <Nav
              onBack={() => go(2)}
              onNext={() =>
                persist(
                  () => saveDesignAction({ template, theme: (restaurant.theme as object) ?? {}, onboarding: true }),
                  4,
                )
              }
              pending={pending}
            />
          </section>
        ) : null}

        {step === 4 && restaurant ? (
          <section className="animate-slide-up">
            <h1 className="text-2xl font-semibold tracking-tight">{o.products.heading}</h1>
            <p className="mt-1 text-sm text-muted">{o.products.body}</p>
            {productCount > 0 ? (
              <Alert tone="success" className="mt-4">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-4" aria-hidden />
                  {fmt(o.products.added, { count: productCount })}
                </span>
              </Alert>
            ) : null}
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {(
                [
                  { id: "manual", icon: Keyboard, title: o.products.manual, body: o.products.manualBody },
                  { id: "image", icon: ImageUp, title: o.products.photo, body: o.products.photoBody },
                  { id: "voice", icon: Mic, title: o.products.voice, body: o.products.voiceBody },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  aria-pressed={mode === opt.id}
                  className={cn(
                    "flex flex-col items-start rounded-xl border bg-surface p-4 text-start transition-shadow hover:shadow-md",
                    mode === opt.id ? "border-brand ring-2 ring-brand/25" : "border-line",
                  )}
                >
                  <opt.icon className="size-6 text-brand" aria-hidden />
                  <span className="mt-3 font-semibold">{opt.title}</span>
                  <span className="mt-0.5 text-sm text-muted">{opt.body}</span>
                </button>
              ))}
            </div>
            {mode ? (
              <Card className="mt-4 p-5">
                {mode === "manual" ? (
                  <QuickAdd currency={restaurant.currency} onDone={() => router.refresh()} />
                ) : (
                  <ImportPanel
                    key={mode}
                    categories={categories}
                    currency={restaurant.currency}
                    aiConfigured={aiConfigured}
                    defaultTab={mode === "image" ? "image" : "voice"}
                    onImported={() => {
                      setMode(null);
                      router.refresh();
                    }}
                  />
                )}
              </Card>
            ) : null}
            <Nav
              onBack={() => go(3)}
              onNext={() => persist(() => setOnboardingStepAction(5), 5)}
              nextLabel={productCount ? m.common.next : m.common.skip}
              pending={pending}
            />
          </section>
        ) : null}

        {step === 5 && restaurant ? (
          <section className="animate-slide-up">
            {published ? (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
                  <PartyPopper className="size-7" aria-hidden />
                </div>
                <h1 className="mt-4 text-2xl font-semibold">{o.publish.published}</h1>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-semibold tracking-tight">{o.publish.heading}</h1>
                <p className="mt-1 text-sm text-muted">{o.publish.body}</p>
              </>
            )}
            {productCount === 0 && !published ? (
              <Alert tone="warning" className="mt-4">
                {o.publish.emptyWarning}
              </Alert>
            ) : null}
            <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto]">
              <Card className="p-5">
                <p className="text-sm font-medium">{m.share.link}</p>
                <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-canvas px-3 py-2" dir="ltr">
                  <span className="min-w-0 flex-1 truncate text-sm">{url}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(url).then(() => toast.success(m.common.copied))}
                  >
                    <Copy className="size-3.5" aria-hidden />
                    {m.common.copy}
                  </Button>
                </div>
                <div className="mt-5 flex items-start gap-5">
                  <QrCode value={menuUrl(restaurant.slug, restaurant.default_locale, { qr: true })} label={m.share.qr} className="size-36 rounded-md border border-line p-1" />
                  <p className="text-sm text-muted">{m.share.qrNote}</p>
                </div>
              </Card>
              <div className="hidden justify-center md:flex">
                <div className="rounded-[28px] border-4 border-ink bg-ink p-1 shadow-lg">
                  <div className="overflow-hidden rounded-[22px]">
                    <TemplateThumb menu={preview} template={template} width={220} height={420} />
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <Button variant="ghost" onClick={() => go(4)} disabled={pending || published}>
                {locale === "ar" ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
                {m.common.back}
              </Button>
              {published ? (
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="secondary">
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {m.nav.openMenu}
                      <ExternalLink className="size-4" aria-hidden />
                    </a>
                  </Button>
                  <Button
                    size="lg"
                    loading={pending}
                    onClick={() =>
                      start(async () => {
                        const r = await completeOnboardingAction();
                        if (!r.ok) return void toast.error(errorText(m, r.error));
                        router.push(`/${locale}/dashboard`);
                      })
                    }
                  >
                    {o.publish.goDashboard}
                  </Button>
                </div>
              ) : (
                <Button
                  size="lg"
                  loading={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await setPublishedAction({ published: true });
                      if (!r.ok) return void toast.error(errorText(m, r.error));
                      setPublished(true);
                    })
                  }
                >
                  {o.publish.publish}
                </Button>
              )}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function Nav({ onBack, onNext, pending, nextLabel }: { onBack: () => void; onNext: () => void; pending: boolean; nextLabel?: string }) {
  const { locale, messages: m } = useI18n();
  return (
    <div className="mt-8 flex items-center justify-between">
      <Button variant="ghost" onClick={onBack} disabled={pending}>
        {locale === "ar" ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        {m.common.back}
      </Button>
      <Button size="lg" onClick={onNext} loading={pending}>
        {nextLabel ?? m.common.next}
      </Button>
    </div>
  );
}
