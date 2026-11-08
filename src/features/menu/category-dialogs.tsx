"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Switch } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { pick } from "@/lib/utils";
import { deleteCategoryAction, saveCategoryAction } from "@/server/actions/menu";
import type { OwnerCategory } from "@/server/menu/owner";

type CategoryEditorProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  category: OwnerCategory | null;
  onSaved: () => void;
};

export function CategoryEditor(props: CategoryEditorProps) {
  if (!props.open) return null;
  return <CategoryEditorDialog key={props.category?.id ?? "new"} {...props} />;
}

function CategoryEditorDialog({ open, onOpenChange, category, onSaved }: CategoryEditorProps) {
  const { messages: m } = useI18n();
  const c = m.menu.category;
  const [form, setForm] = useState({
    name_ar: category?.name_ar ?? "",
    name_en: category?.name_en ?? "",
    description_ar: category?.description_ar ?? "",
    description_en: category?.description_en ?? "",
    is_active: category?.is_active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    if (!form.name_ar.trim() && !form.name_en.trim()) return setError(m.product.nameRequired);
    start(async () => {
      const r = await saveCategoryAction({ id: category?.id, ...form });
      if (!r.ok) return void toast.error(errorText(m, r.error));
      toast.success(m.common.saved);
      onSaved();
      onOpenChange(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={category ? c.editTitle : c.newTitle}
      closeLabel={m.common.close}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button onClick={save} loading={pending}>
            {m.common.save}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={c.nameAr} error={error}>
            {(id, d, inv) => (
              <Input id={id} dir="rtl" value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} maxLength={80} aria-describedby={d} aria-invalid={inv} autoFocus />
            )}
          </Field>
          <Field label={c.nameEn}>
            {(id) => <Input id={id} dir="ltr" value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} maxLength={80} />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={c.descriptionAr} optional optionalLabel={m.common.optional}>
            {(id) => <Textarea id={id} dir="rtl" rows={2} value={form.description_ar} onChange={(e) => setForm({ ...form, description_ar: e.target.value })} maxLength={300} />}
          </Field>
          <Field label={c.descriptionEn} optional optionalLabel={m.common.optional}>
            {(id) => <Textarea id={id} dir="ltr" rows={2} value={form.description_en} onChange={(e) => setForm({ ...form, description_en: e.target.value })} maxLength={300} />}
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">{c.active}</span>
          <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} label={c.active} />
        </label>
      </div>
    </Dialog>
  );
}

export function DeleteCategoryDialog({
  category,
  productCount,
  onOpenChange,
  onDeleted,
}: {
  category: OwnerCategory | null;
  productCount: number;
  onOpenChange: (v: boolean) => void;
  onDeleted: () => void;
}) {
  const { locale, messages: m } = useI18n();
  const c = m.menu.category;
  const [deleteProducts, setDeleteProducts] = useState(false);
  const [pending, start] = useTransition();
  if (!category) return null;
  const name = pick(locale, category.name_ar, category.name_en);
  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={c.deleteTitle}
      description={productCount ? fmt(c.deleteBody, { name, count: productCount }) : c.deleteEmpty}
      confirmLabel={m.common.delete}
      cancelLabel={m.common.cancel}
      loading={pending}
      onConfirm={() =>
        start(async () => {
          const r = await deleteCategoryAction({ id: category.id, deleteProducts });
          if (!r.ok) return void toast.error(errorText(m, r.error));
          toast.success(m.common.done);
          onDeleted();
          onOpenChange(false);
        })
      }
    >
      {productCount ? (
        <div className="flex flex-col gap-2 text-sm" role="radiogroup">
          <label className="flex items-center gap-2">
            <input type="radio" name="del" checked={!deleteProducts} onChange={() => setDeleteProducts(false)} className="accent-[var(--color-brand)]" />
            {c.deleteMoveProducts}
          </label>
          <label className="flex items-center gap-2 text-danger">
            <input type="radio" name="del" checked={deleteProducts} onChange={() => setDeleteProducts(true)} className="accent-[var(--color-danger)]" />
            {c.deleteWithProducts}
          </label>
        </div>
      ) : null}
    </ConfirmDialog>
  );
}
