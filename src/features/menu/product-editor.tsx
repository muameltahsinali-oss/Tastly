"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Languages, Plus, Sparkles, Tags, Trash2, Undo2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/display";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Dialog, Menu, MenuContent, MenuItem, MenuTrigger, Switch } from "@/components/ui/primitives";
import { ImagePicker } from "@/components/image-picker";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { cn, pick } from "@/lib/utils";
import { CURRENCIES, parsePrice } from "@/lib/money";
import type { OptionKind } from "@/lib/supabase/database.types";
import { saveProductAction } from "@/server/actions/menu";
import { aiAssistAction, type AssistSuggestion } from "@/server/actions/ai";
import type { OwnerCategory, OwnerProduct } from "@/server/menu/owner";

type Option = { key: string; kind: OptionKind; name_ar: string; name_en: string; price: string };
type Form = {
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  price: string;
  currency: string;
  category_id: string;
  is_available: boolean;
  is_featured: boolean;
  tags: string[];
  options: Option[];
};

function toForm(p: OwnerProduct | null, categoryId: string | null): Form {
  return {
    name_ar: p?.name_ar ?? "",
    name_en: p?.name_en ?? "",
    description_ar: p?.description_ar ?? "",
    description_en: p?.description_en ?? "",
    price: p ? String(p.price) : "",
    currency: p?.currency ?? "",
    category_id: p?.category_id ?? categoryId ?? "",
    is_available: p?.is_available ?? true,
    is_featured: p?.is_featured ?? false,
    tags: p?.tags ?? [],
    options: (p?.options ?? []).map((o) => ({
      key: o.id,
      kind: o.kind,
      name_ar: o.name_ar ?? "",
      name_en: o.name_en ?? "",
      price: String(o.price),
    })),
  };
}

type EditorProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  product: OwnerProduct | null;
  defaultCategoryId: string | null;
  categories: OwnerCategory[];
  currency: string;
  aiConfigured: boolean;
  onSaved: () => void;
};

/** Mounts a fresh editor per open so form state always starts from the product. */
export function ProductEditor(props: EditorProps) {
  if (!props.open) return null;
  return <ProductEditorDialog key={props.product?.id ?? `new-${props.defaultCategoryId ?? ""}`} {...props} />;
}

function ProductEditorDialog({
  open,
  onOpenChange,
  product,
  defaultCategoryId,
  categories,
  currency,
  aiConfigured,
  onSaved,
}: EditorProps) {
  const { locale, messages: m } = useI18n();
  const p = m.product;
  const [form, setForm] = useState<Form>(() => toForm(product, defaultCategoryId));
  const [image, setImage] = useState<{ file: File | null; removed: boolean }>({ file: null, removed: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tagInput, setTagInput] = useState("");
  const [pending, start] = useTransition();
  const [aiPending, startAi] = useTransition();
  const [history, setHistory] = useState<Form[]>([]);
  const [issues, setIssues] = useState<AssistSuggestion | null>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const effectiveCurrency = form.currency || currency;

  function addTag(raw: string) {
    const t = raw.trim().toLowerCase().slice(0, 30);
    if (!t || form.tags.includes(t) || form.tags.length >= 12) return;
    set("tags", [...form.tags, t]);
  }

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!form.name_ar.trim() && !form.name_en.trim()) e.name = p.nameRequired;
    if (parsePrice(form.price, effectiveCurrency) === null) e.price = p.priceInvalid;
    form.options.forEach((o) => {
      if (!o.name_ar.trim() && !o.name_en.trim()) e[`opt-${o.key}`] = p.nameRequired;
      else if (parsePrice(o.price, effectiveCurrency) === null) e[`opt-${o.key}`] = p.priceInvalid;
    });
    return e;
  }

  function save() {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = {
      name_ar: form.name_ar,
      name_en: form.name_en,
      description_ar: form.description_ar,
      description_en: form.description_en,
      price: form.price,
      currency: form.currency || null,
      category_id: form.category_id || null,
      is_available: form.is_available,
      is_featured: form.is_featured,
      tags: form.tags,
      options: form.options.map((o) => ({ kind: o.kind, name_ar: o.name_ar, name_en: o.name_en, price: o.price })),
    };
    const fd = new FormData();
    if (product) fd.set("id", product.id);
    fd.set("payload", JSON.stringify(payload));
    if (image.file) fd.set("image", image.file);
    if (image.removed) fd.set("remove_image", "1");
    start(async () => {
      const r = await saveProductAction(fd);
      if (!r.ok) {
        toast.error(errorText(m, r.error));
        if (r.fieldErrors) setErrors(Object.fromEntries(Object.entries(r.fieldErrors).map(([k, v]) => [k, errorText(m, v)])));
        return;
      }
      toast.success(product ? p.updated : p.created);
      onSaved();
      onOpenChange(false);
    });
  }

  /* ---------------------------------------------------------- AI assistant */
  function runAi(action: Parameters<typeof aiAssistAction>[0]["action"], target?: "ar" | "en") {
    startAi(async () => {
      const r = await aiAssistAction({
        action,
        target,
        product: {
          id: product?.id ?? null,
          name_ar: form.name_ar || null,
          name_en: form.name_en || null,
          description_ar: form.description_ar || null,
          description_en: form.description_en || null,
          price: parsePrice(form.price, effectiveCurrency),
          tags: form.tags,
          category_id: form.category_id || null,
        },
      });
      if (!r.ok) return void toast.error(errorText(m, r.error));
      const s = r.data;
      if (action === "check") {
        setIssues(s);
        return;
      }
      // Apply as a reviewable, undoable change (never saved until the user clicks Save).
      setHistory((h) => [...h, form]);
      setForm((f) => ({
        ...f,
        ...(s.name_ar !== undefined ? { name_ar: s.name_ar } : {}),
        ...(s.name_en !== undefined ? { name_en: s.name_en } : {}),
        ...(s.description_ar !== undefined ? { description_ar: s.description_ar } : {}),
        ...(s.description_en !== undefined ? { description_en: s.description_en } : {}),
        ...(s.tags ? { tags: Array.from(new Set([...f.tags, ...s.tags.map((t) => t.toLowerCase())])).slice(0, 12) } : {}),
        ...(s.category_id ? { category_id: s.category_id } : {}),
      }));
      if (action === "suggest_category" && !s.category_id && s.category) toast.message(`${m.ai.suggestion}: ${s.category}`);
      else toast.success(m.ai.applied);
    });
  }

  const hasDescription = Boolean(form.description_ar.trim() || form.description_en.trim());
  const variants = form.options.filter((o) => o.kind === "variant");
  const addons = form.options.filter((o) => o.kind === "addon");
  const catOptions = useMemo(() => categories.map((c) => ({ id: c.id, name: pick(locale, c.name_ar, c.name_en) })), [categories, locale]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="xl"
      title={product ? p.editTitle : p.newTitle}
      closeLabel={m.common.close}
      footer={
        <>
          <p className="me-auto hidden text-xs text-muted sm:block">{aiConfigured ? m.ai.reviewNote : null}</p>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            {m.common.cancel}
          </Button>
          <Button onClick={save} loading={pending}>
            {m.common.save}
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <div className="flex flex-col gap-4">
          {aiConfigured ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand/20 bg-brand-soft/50 p-2">
              <span className="inline-flex items-center gap-1.5 px-1 text-sm font-medium text-brand-ink">
                <Sparkles className="size-4" aria-hidden />
                {m.ai.assistant}
              </span>
              <Button size="sm" variant="secondary" loading={aiPending} onClick={() => runAi(hasDescription ? "improve_description" : "write_description")}>
                <Wand2 className="size-3.5" aria-hidden />
                {hasDescription ? m.ai.improveDescription : m.ai.writeDescription}
              </Button>
              <Menu>
                <MenuTrigger asChild>
                  <Button size="sm" variant="secondary" disabled={aiPending}>
                    <Languages className="size-3.5" aria-hidden />
                    {m.ai.translate}
                  </Button>
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuItem onSelect={() => runAi("translate", "en")}>{m.ai.translateToEn}</MenuItem>
                  <MenuItem onSelect={() => runAi("translate", "ar")}>{m.ai.translateToAr}</MenuItem>
                </MenuContent>
              </Menu>
              <Menu>
                <MenuTrigger asChild>
                  <Button size="sm" variant="ghost" disabled={aiPending}>
                    {m.common.actions}
                  </Button>
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuItem onSelect={() => runAi("suggest_category")}>{m.ai.suggestCategory}</MenuItem>
                  <MenuItem onSelect={() => runAi("suggest_tags")}>
                    <Tags className="size-4" aria-hidden />
                    {m.ai.suggestTags}
                  </MenuItem>
                  <MenuItem onSelect={() => runAi("standardize_name")}>{m.ai.standardizeName}</MenuItem>
                  <MenuItem onSelect={() => runAi("check")}>
                    <AlertTriangle className="size-4" aria-hidden />
                    {m.ai.checkProduct}
                  </MenuItem>
                </MenuContent>
              </Menu>
              {history.length ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ms-auto"
                  onClick={() => {
                    setForm(history[history.length - 1]);
                    setHistory((h) => h.slice(0, -1));
                  }}
                >
                  <Undo2 className="size-3.5" aria-hidden />
                  {m.ai.undo}
                </Button>
              ) : null}
            </div>
          ) : null}

          {issues ? (
            <Alert tone={issues.issues?.length || issues.duplicates?.length ? "warning" : "success"} title={issues.issues?.length || issues.duplicates?.length ? m.ai.issuesFound : m.ai.noIssues}>
              <ul className="list-disc ps-5">
                {issues.duplicates?.map((d) => (
                  <li key={d.id}>
                    {m.ai.duplicatesFound}: {d.name}
                  </li>
                ))}
                {issues.issues?.map((i, idx) => (
                  <li key={idx}>{(locale === "ar" ? i.message_ar : i.message_en) ?? i.message_en ?? i.message_ar ?? i.field}</li>
                ))}
              </ul>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={p.nameAr} error={errors.name}>
              {(id, d, inv) => <Input id={id} dir="rtl" value={form.name_ar} onChange={(e) => set("name_ar", e.target.value)} maxLength={120} aria-describedby={d} aria-invalid={inv} />}
            </Field>
            <Field label={p.nameEn}>
              {(id) => <Input id={id} dir="ltr" value={form.name_en} onChange={(e) => set("name_en", e.target.value)} maxLength={120} />}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={p.descriptionAr} optional optionalLabel={m.common.optional}>
              {(id) => <Textarea id={id} dir="rtl" rows={3} value={form.description_ar} onChange={(e) => set("description_ar", e.target.value)} maxLength={1000} />}
            </Field>
            <Field label={p.descriptionEn} optional optionalLabel={m.common.optional}>
              {(id) => <Textarea id={id} dir="ltr" rows={3} value={form.description_en} onChange={(e) => set("description_en", e.target.value)} maxLength={1000} />}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={p.price} error={errors.price}>
              {(id, d, inv) => (
                <Input id={id} dir="ltr" inputMode="decimal" className="tabular" value={form.price} onChange={(e) => set("price", e.target.value)} aria-describedby={d} aria-invalid={inv} />
              )}
            </Field>
            <Field label={p.currency}>
              {(id) => (
                <Select id={id} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                  <option value="">{currency}</option>
                  {CURRENCIES.filter((c) => c.code !== currency).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={p.category}>
              {(id) => (
                <Select id={id} value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                  <option value="">{m.common.uncategorized}</option>
                  {catOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <OptionList
            title={p.variants}
            hint={p.variantsHint}
            addLabel={p.addVariant}
            items={variants}
            errors={errors}
            onAdd={() => set("options", [...form.options, { key: crypto.randomUUID(), kind: "variant", name_ar: "", name_en: "", price: "" }])}
            onChange={(key, patch) => set("options", form.options.map((o) => (o.key === key ? { ...o, ...patch } : o)))}
            onRemove={(key) => set("options", form.options.filter((o) => o.key !== key))}
          />
          <OptionList
            title={p.addons}
            hint={p.addonsHint}
            addLabel={p.addAddon}
            items={addons}
            errors={errors}
            onAdd={() => set("options", [...form.options, { key: crypto.randomUUID(), kind: "addon", name_ar: "", name_en: "", price: "" }])}
            onChange={(key, patch) => set("options", form.options.map((o) => (o.key === key ? { ...o, ...patch } : o)))}
            onRemove={(key) => set("options", form.options.filter((o) => o.key !== key))}
          />
        </div>

        <div className="flex flex-col gap-5">
          <ImagePicker label={p.image} currentUrl={product?.image_url ?? null} onChange={setImage} />
          <p className="-mt-3 text-xs text-muted">{p.imageHint}</p>
          <ToggleRow label={p.available} hint={p.availableHint} checked={form.is_available} onChange={(v) => set("is_available", v)} />
          <ToggleRow label={p.featured} hint={p.featuredHint} checked={form.is_featured} onChange={(v) => set("is_featured", v)} />
          <div>
            <label htmlFor="tag-input" className="text-sm font-medium">
              {p.tags}
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {form.tags.map((t) => (
                <Badge key={t} className="pe-1">
                  {t}
                  <button type="button" onClick={() => set("tags", form.tags.filter((x) => x !== t))} aria-label={`${m.common.remove} ${t}`} className="rounded-full p-0.5 hover:bg-line">
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <Input
              id="tag-input"
              className="mt-2"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag(tagInput);
                  setTagInput("");
                }
              }}
              onBlur={() => {
                addTag(tagInput);
                setTagInput("");
              }}
              aria-describedby="tag-hint"
            />
            <p id="tag-hint" className="mt-1 text-xs text-muted">
              {p.tagsHint}
            </p>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-3">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </label>
  );
}

function OptionList({
  title,
  hint,
  addLabel,
  items,
  errors,
  onAdd,
  onChange,
  onRemove,
}: {
  title: string;
  hint: string;
  addLabel: string;
  items: Option[];
  errors: Record<string, string>;
  onAdd: () => void;
  onChange: (key: string, patch: Partial<Option>) => void;
  onRemove: (key: string) => void;
}) {
  const { messages: m } = useI18n();
  return (
    <fieldset className="rounded-lg border border-line p-3">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <p className="text-xs text-muted">{hint}</p>
      {items.length ? (
        <ul className="mt-3 flex flex-col gap-2">
          {items.map((o) => (
            <li key={o.key}>
              <div className="grid grid-cols-[1fr_1fr_100px_auto] gap-2">
                <Input dir="rtl" value={o.name_ar} onChange={(e) => onChange(o.key, { name_ar: e.target.value })} placeholder={m.product.nameAr} aria-label={m.product.nameAr} maxLength={80} />
                <Input dir="ltr" value={o.name_en} onChange={(e) => onChange(o.key, { name_en: e.target.value })} placeholder={m.product.nameEn} aria-label={m.product.nameEn} maxLength={80} />
                <Input dir="ltr" inputMode="decimal" className="tabular" value={o.price} onChange={(e) => onChange(o.key, { price: e.target.value })} placeholder={m.product.optionPrice} aria-label={m.product.optionPrice} />
                <Button variant="ghost" size="icon" onClick={() => onRemove(o.key)} aria-label={m.common.remove}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {errors[`opt-${o.key}`] ? <p className="mt-1 text-xs text-danger">{errors[`opt-${o.key}`]}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Button variant="ghost" size="sm" className={cn("mt-2")} onClick={onAdd}>
        <Plus className="size-3.5" aria-hidden />
        {addLabel}
      </Button>
    </fieldset>
  );
}
