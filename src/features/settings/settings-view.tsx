"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/display";
import { Field, Input, Select } from "@/components/ui/form";
import { ConfirmDialog, Switch } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { CURRENCIES } from "@/lib/money";
import type { RestaurantRow } from "@/lib/supabase/database.types";
import { ProfileForm } from "@/features/restaurant/profile-form";
import {
  deleteRestaurantAction,
  saveRestaurantLocalesAction,
  setPublishedAction,
  updateMenuSettingsAction,
} from "@/server/actions/restaurant";

export function SettingsView({ restaurant }: { restaurant: RestaurantRow & { logo_url: string | null; cover_url: string | null } }) {
  const { locale, messages: m } = useI18n();
  const s = m.settings;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [locales, setLocales] = useState(restaurant.locales);
  const [defaultLocale, setDefaultLocale] = useState(restaurant.default_locale);
  const [currency, setCurrency] = useState(restaurant.currency);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState("");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(errorText(m, r.error));
      toast.success(m.common.saved);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={s.title} description={s.subtitle} />
      <Card>
        <CardHeader title={s.profile} />
        <div className="p-5">
          <ProfileForm
            initial={restaurant}
            variant="settings"
            submitLabel={m.common.save}
            onSaved={() => {
              toast.success(m.common.saved);
              router.refresh();
            }}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title={s.menuSettings} />
        <div className="flex flex-col gap-5 p-5">
          <label className="flex items-start justify-between gap-4">
            <span>
              <span className="block text-sm font-medium">{s.published}</span>
              <span className="block text-xs text-muted">{s.publishedHint}</span>
            </span>
            <Switch checked={restaurant.is_published} onCheckedChange={(v) => run(() => setPublishedAction({ published: v }))} label={s.published} />
          </label>
          <label className="flex items-start justify-between gap-4">
            <span>
              <span className="block text-sm font-medium">{s.whatsappOrdering}</span>
              <span className="block text-xs text-muted">{s.whatsappOrderingHint}</span>
            </span>
            <Switch
              checked={restaurant.whatsapp_ordering}
              disabled={!restaurant.whatsapp && !restaurant.whatsapp_ordering}
              onCheckedChange={(v) => run(() => updateMenuSettingsAction({ whatsapp_ordering: v }))}
              label={s.whatsappOrdering}
            />
          </label>
          <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
            <fieldset>
              <legend className="text-sm font-medium">{m.onboarding.language.menuLanguages}</legend>
              <div className="mt-2 flex gap-4">
                {(["ar", "en"] as const).map((l) => (
                  <label key={l} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={locales.includes(l)}
                      onChange={(e) => {
                        const next = e.target.checked ? Array.from(new Set([...locales, l])) : locales.filter((x) => x !== l);
                        if (!next.length) return;
                        setLocales(next);
                        if (!next.includes(defaultLocale)) setDefaultLocale(next[0]);
                      }}
                      className="size-4 accent-[var(--color-brand)]"
                    />
                    {l === "ar" ? "العربية" : "English"}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label={m.onboarding.language.defaultLanguage}>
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
            <Field label={m.onboarding.language.currency}>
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
          <div className="flex justify-end">
            <Button
              variant="secondary"
              loading={pending}
              onClick={() => run(() => saveRestaurantLocalesAction({ locales, default_locale: defaultLocale, currency }))}
            >
              {m.common.save}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="border-danger/30">
        <CardHeader title={<span className="text-danger">{s.dangerZone}</span>} />
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="max-w-xl text-sm text-ink-soft">{fmt(s.deleteRestaurantBody, { slug: restaurant.slug })}</p>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            {s.deleteRestaurant}
          </Button>
        </div>
      </Card>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(o) => {
          setConfirmDelete(o);
          setConfirmSlug("");
        }}
        title={s.deleteRestaurant}
        description={fmt(s.deleteRestaurantBody, { slug: restaurant.slug })}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        loading={pending}
        onConfirm={() => {
          if (confirmSlug.trim() !== restaurant.slug) return;
          start(async () => {
            const r = await deleteRestaurantAction(confirmSlug);
            if (!r.ok) return void toast.error(errorText(m, r.error));
            router.push(`/${locale}/onboarding`);
          });
        }}
      >
        <Input value={confirmSlug} onChange={(e) => setConfirmSlug(e.target.value)} dir="ltr" placeholder={restaurant.slug} aria-label={restaurant.slug} />
      </ConfirmDialog>
    </div>
  );
}
