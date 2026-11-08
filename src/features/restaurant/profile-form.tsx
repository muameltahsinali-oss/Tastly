"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/display";
import { ImagePicker } from "@/components/image-picker";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { checkSlugAction, saveRestaurantProfileAction, suggestSlugAction } from "@/server/actions/restaurant";
import type { BusinessType, RestaurantRow } from "@/lib/supabase/database.types";
import { publicSiteUrl } from "@/lib/site";

const BUSINESS_TYPES: BusinessType[] = ["restaurant", "cafe", "bakery", "dessert_shop", "fast_food", "fine_dining", "other"];

type Initial = Partial<
  Pick<
    RestaurantRow,
    | "name_ar"
    | "name_en"
    | "business_type"
    | "description_ar"
    | "description_en"
    | "phone"
    | "whatsapp"
    | "address"
    | "instagram"
    | "maps_url"
    | "slug"
  >
> & { logo_url?: string | null; cover_url?: string | null };

/**
 * Restaurant profile form shared by onboarding (step 1) and Settings.
 * `variant="onboarding"` shows the essentials only.
 */
export function ProfileForm({
  initial,
  variant,
  submitLabel,
  onSaved,
}: {
  initial: Initial | null;
  variant: "onboarding" | "settings";
  submitLabel: string;
  onSaved?: (r: { id: string; slug: string }) => void;
}) {
  const { locale, messages: m } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [slugState, setSlugState] = useState<"idle" | "checking" | "ok" | "taken">(initial?.slug ? "ok" : "idle");
  const [images, setImages] = useState<{ logo?: { file: File | null; removed: boolean }; cover?: { file: File | null; removed: boolean } }>({});
  const nameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slugTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read inside async callbacks: a link typed by the owner must never be overwritten by a late suggestion.
  const slugTouchedRef = useRef(Boolean(initial?.slug));

  function suggestFrom(name: string) {
    if (slugTouched || !name.trim()) return;
    if (nameTimer.current) clearTimeout(nameTimer.current);
    nameTimer.current = setTimeout(async () => {
      if (slugTouchedRef.current) return;
      const r = await suggestSlugAction(name);
      if (r.ok && !slugTouchedRef.current) {
        setSlug(r.data.slug);
        setSlugState("ok");
      }
    }, 500);
  }

  function checkSlug(value: string) {
    if (slugTimer.current) clearTimeout(slugTimer.current);
    if (!value) return setSlugState("idle");
    setSlugState("checking");
    slugTimer.current = setTimeout(async () => {
      const r = await checkSlugAction(value);
      setSlugState(r.ok && r.data.available ? "ok" : "taken");
    }, 450);
  }

  function submit(form: HTMLFormElement) {
    const fd = new FormData(form);
    fd.set("slug", slug);
    fd.set("ui_locale", locale);
    if (variant === "onboarding") fd.set("onboarding", "1");
    for (const kind of ["logo", "cover"] as const) {
      const img = images[kind];
      if (img?.file) fd.set(kind, img.file);
      else fd.delete(kind);
      if (img?.removed) fd.set(`remove_${kind}`, "1");
    }
    setError(null);
    setFieldErrors({});
    start(async () => {
      const r = await saveRestaurantProfileAction(fd);
      if (!r.ok) {
        setError(r.error);
        setFieldErrors(r.fieldErrors ?? {});
        if (r.error === "slug_taken") setSlugState("taken");
        return;
      }
      setImages({});
      onSaved?.(r.data);
    });
  }

  const err = (k: string) => (fieldErrors[k] ? errorText(m, fieldErrors[k]) : null);
  const b = m.onboarding.business;
  const host = publicSiteUrl().replace(/^https?:\/\//, "");

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      {error && error !== "validation" ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={b.nameAr} error={err("name_ar")}>
          {(id, d, inv) => (
            <Input
              id={id}
              name="name_ar"
              dir="rtl"
              defaultValue={initial?.name_ar ?? ""}
              onChange={(e) => suggestFrom(e.target.value)}
              aria-describedby={d}
              aria-invalid={inv}
              maxLength={120}
            />
          )}
        </Field>
        <Field label={b.nameEn} error={err("name_en")}>
          {(id, d, inv) => (
            <Input
              id={id}
              name="name_en"
              dir="ltr"
              defaultValue={initial?.name_en ?? ""}
              onChange={(e) => suggestFrom(e.target.value)}
              aria-describedby={d}
              aria-invalid={inv}
              maxLength={120}
            />
          )}
        </Field>
      </div>
      <p className="-mt-3 text-xs text-muted">{b.nameHint}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={b.type}>
          {(id) => (
            <Select id={id} name="business_type" defaultValue={initial?.business_type ?? "restaurant"}>
              {BUSINESS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {m.businessTypes[t]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label={b.link}
          hint={slugState === "taken" ? null : b.linkHint}
          error={slugState === "taken" ? m.errors.slugTaken : err("slug")}
        >
          {(id, d, inv) => (
            <div className="flex items-center rounded-md border border-line-strong bg-surface shadow-xs focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15" dir="ltr">
              <span className="ps-3 text-sm whitespace-nowrap text-muted">{host}/m/</span>
              <input
                id={id}
                value={slug}
                onChange={(e) => {
                  const next = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 48);
                  slugTouchedRef.current = true;
                  if (nameTimer.current) clearTimeout(nameTimer.current);
                  setSlugTouched(true);
                  setSlug(next);
                  checkSlug(next);
                }}
                aria-describedby={d}
                aria-invalid={inv}
                className="h-10 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"
                autoCapitalize="off"
                spellCheck={false}
              />
              <span className="pe-3" aria-live="polite">
                {slugState === "checking" ? <Loader2 className="size-4 animate-spin text-muted" /> : null}
                {slugState === "ok" ? <Check className="size-4 text-success" aria-label="OK" /> : null}
                {slugState === "taken" ? <X className="size-4 text-danger" aria-label={m.errors.slugTaken} /> : null}
              </span>
            </div>
          )}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`${b.description} (${m.common.arabic})`} optional optionalLabel={m.common.optional}>
          {(id) => <Textarea id={id} name="description_ar" dir="rtl" defaultValue={initial?.description_ar ?? ""} maxLength={600} rows={2} />}
        </Field>
        <Field label={`${b.description} (${m.common.english})`} optional optionalLabel={m.common.optional}>
          {(id) => (
            <Textarea
              id={id}
              name="description_en"
              dir="ltr"
              placeholder={locale === "en" ? b.descriptionPlaceholder : undefined}
              defaultValue={initial?.description_en ?? ""}
              maxLength={600}
              rows={2}
            />
          )}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={b.phone} optional optionalLabel={m.common.optional} error={err("phone")}>
          {(id, d, inv) => (
            <Input id={id} name="phone" type="tel" dir="ltr" defaultValue={initial?.phone ?? ""} aria-describedby={d} aria-invalid={inv} />
          )}
        </Field>
        <Field label={b.whatsapp} hint={b.whatsappHint} optional optionalLabel={m.common.optional} error={err("whatsapp")}>
          {(id, d, inv) => (
            <Input
              id={id}
              name="whatsapp"
              type="tel"
              dir="ltr"
              inputMode="numeric"
              defaultValue={initial?.whatsapp ?? ""}
              aria-describedby={d}
              aria-invalid={inv}
            />
          )}
        </Field>
      </div>

      <Field label={b.address} optional optionalLabel={m.common.optional}>
        {(id) => <Input id={id} name="address" defaultValue={initial?.address ?? ""} maxLength={240} />}
      </Field>

      {variant === "settings" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={m.settings.instagram} optional optionalLabel={m.common.optional}>
            {(id) => <Input id={id} name="instagram" dir="ltr" defaultValue={initial?.instagram ?? ""} maxLength={60} />}
          </Field>
          <Field label={m.settings.mapsUrl} optional optionalLabel={m.common.optional} error={err("maps_url")}>
            {(id, d, inv) => (
              <Input id={id} name="maps_url" type="url" dir="ltr" placeholder="https://maps.app.goo.gl/…" defaultValue={initial?.maps_url ?? ""} aria-describedby={d} aria-invalid={inv} />
            )}
          </Field>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
        <ImagePicker label={b.logo} currentUrl={initial?.logo_url ?? null} onChange={(v) => setImages((s) => ({ ...s, logo: v }))} />
        <ImagePicker label={b.cover} aspect="wide" currentUrl={initial?.cover_url ?? null} onChange={(v) => setImages((s) => ({ ...s, cover: v }))} />
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={pending} disabled={slugState === "taken" || slugState === "checking" || !slug}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
