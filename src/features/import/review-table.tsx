"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { cn, pick } from "@/lib/utils";
import { parsePrice } from "@/lib/money";
import { draftToImportPayload, type ReviewDraft, type ReviewItem } from "@/lib/ai/extraction";
import { importProductsAction } from "@/server/actions/menu";

export type ExistingCategory = { id: string; name_ar: string | null; name_en: string | null };

/** Normalizes a draft so every category option is addressable by key (existing → `e-<id>`). */
export function withExistingCategories(draft: ReviewDraft, existing: ExistingCategory[]): ReviewDraft {
  const remap = new Map<string, string>();
  const categories = draft.categories.filter((c) => {
    if (c.existing_id) {
      remap.set(c.key, `e-${c.existing_id}`);
      return false;
    }
    return true;
  });
  return {
    ...draft,
    categories: [
      ...categories,
      ...existing.map((c) => ({ key: `e-${c.id}`, name_ar: c.name_ar, name_en: c.name_en, existing_id: c.id })),
    ],
    items: draft.items.map((i) => ({ ...i, category_key: i.category_key ? (remap.get(i.category_key) ?? i.category_key) : null })),
  };
}

export function ReviewTable({
  initial,
  currency,
  onDone,
  onCancel,
}: {
  initial: ReviewDraft;
  currency: string;
  onDone: (count: number) => void;
  onCancel: () => void;
}) {
  const { locale, messages: m } = useI18n();
  const r = m.import.review;
  const [draft, setDraft] = useState(initial);
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.items.map((i) => [i.id, i.price !== null ? String(i.price) : ""])),
  );
  const [pending, start] = useTransition();

  const update = (id: string, patch: Partial<ReviewItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

  const included = draft.items.filter((i) => i.include);
  const invalid = included.filter((i) => i.price === null || !(i.name_ar || i.name_en));
  const newCats = useMemo(
    () => draft.categories.filter((c) => !c.existing_id && included.some((i) => i.category_key === c.key)),
    [draft.categories, included],
  );

  function submit() {
    start(async () => {
      const res = await importProductsAction(draftToImportPayload(draft));
      if (!res.ok) {
        toast.error(errorText(m, res.error));
        return;
      }
      toast.success(fmt(r.imported, { count: res.data.products }));
      onDone(res.data.products);
    });
  }

  if (draft.items.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-surface p-8 text-center">
        <p className="text-sm text-ink-soft">{r.nothing}</p>
        {draft.notes.length ? (
          <div className="mx-auto mt-4 max-w-md rounded-md bg-canvas px-4 py-3 text-start text-sm text-ink-soft">
            <p className="font-medium text-ink">{r.notes}</p>
            <ul className="mt-1 list-disc ps-5">
              {draft.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="mx-auto mt-3 max-w-md text-xs text-muted">{r.nothingHint}</p>
        <Button variant="secondary" className="mt-4" onClick={onCancel}>
          {m.common.retry}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">{r.heading}</h3>
          <p className="text-sm text-muted">{r.body}</p>
        </div>
        <div className="flex gap-2">
          <Badge tone="brand">{fmt(r.found, { count: draft.items.length })}</Badge>
          {newCats.length ? <Badge>{fmt(r.categoriesFound, { count: newCats.length })}</Badge> : null}
        </div>
      </div>

      {draft.notes.length ? (
        <div className="rounded-md border border-line bg-canvas px-4 py-3 text-sm text-ink-soft">
          <p className="font-medium text-ink">{r.notes}</p>
          <ul className="mt-1 list-disc ps-5">
            {draft.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="flex flex-col gap-2">
        {draft.items.map((item) => {
          const missingPrice = item.price === null;
          return (
            <li
              key={item.id}
              className={cn(
                "rounded-lg border bg-surface p-3 transition-opacity",
                item.include ? "border-line" : "border-dashed border-line opacity-60",
                item.include && (missingPrice || item.issues.includes("low_confidence")) && "border-warning/50",
              )}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={item.include}
                  onChange={(e) => update(item.id, { include: e.target.checked })}
                  className="mt-2.5 size-4 accent-[var(--color-brand)]"
                  aria-label={r.include}
                />
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1fr_120px_180px]">
                  <input
                    value={item.name_ar ?? ""}
                    onChange={(e) => update(item.id, { name_ar: e.target.value || null })}
                    dir="rtl"
                    placeholder={m.product.nameAr}
                    aria-label={m.product.nameAr}
                    className="h-9 rounded-md border border-line-strong px-2.5 text-sm focus:border-brand focus:outline-none"
                  />
                  <input
                    value={item.name_en ?? ""}
                    onChange={(e) => update(item.id, { name_en: e.target.value || null })}
                    dir="ltr"
                    placeholder={m.product.nameEn}
                    aria-label={m.product.nameEn}
                    className="h-9 rounded-md border border-line-strong px-2.5 text-sm focus:border-brand focus:outline-none"
                  />
                  <input
                    value={priceInputs[item.id] ?? ""}
                    onChange={(e) => {
                      setPriceInputs((p) => ({ ...p, [item.id]: e.target.value }));
                      const parsed = parsePrice(e.target.value, currency);
                      update(item.id, {
                        price: parsed,
                        issues: parsed === null ? Array.from(new Set([...item.issues, "price_missing" as const])) : item.issues.filter((x) => x !== "price_missing"),
                      });
                    }}
                    inputMode="decimal"
                    dir="ltr"
                    placeholder={m.product.price}
                    aria-label={m.product.price}
                    aria-invalid={item.include && missingPrice}
                    className="h-9 rounded-md border border-line-strong px-2.5 text-sm tabular focus:border-brand focus:outline-none aria-invalid:border-warning"
                  />
                  <select
                    value={item.category_key ?? ""}
                    onChange={(e) => update(item.id, { category_key: e.target.value || null })}
                    aria-label={m.product.category}
                    className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm focus:border-brand focus:outline-none"
                  >
                    <option value="">{m.common.uncategorized}</option>
                    {draft.categories.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.existing_id ? pick(locale, c.name_ar, c.name_en) : fmt(r.newCategory, { name: pick(locale, c.name_ar, c.name_en) })}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="mt-1 inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-sunken hover:text-danger"
                  onClick={() => setDraft((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }))}
                  aria-label={m.common.remove}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {(item.description_ar || item.description_en || item.variants.length || item.issues.length) && item.include ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 ps-7 text-xs">
                  {item.issues.includes("duplicate") && item.duplicate_of ? (
                    <Badge tone="warning">
                      <Copy className="size-3" aria-hidden />
                      {fmt(r.duplicate, { name: item.duplicate_of.name })}
                    </Badge>
                  ) : null}
                  {missingPrice ? (
                    <Badge tone="warning">
                      <AlertTriangle className="size-3" aria-hidden />
                      {r.priceMissing}
                    </Badge>
                  ) : null}
                  {item.issues.includes("low_confidence") ? <Badge tone="warning">{r.lowConfidence}</Badge> : null}
                  {item.variants.length ? (
                    <span className="text-muted">
                      {m.product.variants}:{" "}
                      {item.variants.map((v) => `${pick(locale, v.name_ar, v.name_en)} ${v.price ?? "?"}`).join(" · ")}
                    </span>
                  ) : null}
                  {item.description_ar || item.description_en ? (
                    <span className="line-clamp-1 text-muted">{pick(locale, item.description_ar, item.description_en)}</span>
                  ) : null}
                  {item.note ? <span className="text-muted italic">{item.note}</span> : null}
                </div>
              ) : null}
              {!item.include && item.duplicate_of ? (
                <p className="mt-1 ps-7 text-xs text-muted">{fmt(r.duplicate, { name: item.duplicate_of.name })}</p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/95 px-1 py-3 backdrop-blur">
        <p className="text-sm text-muted" aria-live="polite">
          {invalid.length ? `${r.priceMissing}: ${invalid.length}` : fmt(m.common.selected, { count: included.length })}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            {m.common.cancel}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!included.length || invalid.length > 0}>
            {pending ? r.importing : fmt(r.importSelected, { count: included.length })}
          </Button>
        </div>
      </div>
    </div>
  );
}
