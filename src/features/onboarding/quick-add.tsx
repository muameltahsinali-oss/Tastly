"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { parsePrice } from "@/lib/money";
import { importProductsAction } from "@/server/actions/menu";

/** Fast manual entry: one category + several "name / price" rows, saved atomically. */
export function QuickAdd({ currency, onDone }: { currency: string; onDone: (n: number) => void }) {
  const { locale, messages: m } = useI18n();
  const [category, setCategory] = useState("");
  const [rows, setRows] = useState([{ name: "", price: "" }, { name: "", price: "" }, { name: "", price: "" }]);
  const [pending, start] = useTransition();
  const filled = rows.filter((r) => r.name.trim());
  const invalid = filled.some((r) => parsePrice(r.price, currency) === null);
  const isArabic = (s: string) => /[؀-ۿ]/.test(s);

  function save() {
    start(async () => {
      const key = "k1";
      const res = await importProductsAction({
        new_categories: category.trim()
          ? [{ key, ...(isArabic(category) ? { name_ar: category.trim() } : { name_en: category.trim() }) }]
          : [],
        items: filled.map((r) => ({
          ...(isArabic(r.name) ? { name_ar: r.name.trim() } : { name_en: r.name.trim() }),
          price: parsePrice(r.price, currency) ?? NaN,
          category_key: category.trim() ? key : null,
        })),
      });
      if (!res.ok) return void toast.error(errorText(m, res.error));
      toast.success(fmt(m.import.review.imported, { count: res.data.products }));
      setRows([{ name: "", price: "" }, { name: "", price: "" }, { name: "", price: "" }]);
      setCategory("");
      onDone(res.data.products);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label={m.product.category}>
        {(id) => (
          <Input
            id={id}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder={locale === "ar" ? "مثال: البرغر" : "e.g. Burgers"}
            maxLength={80}
          />
        )}
      </Field>
      <div className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            <Input
              value={r.name}
              onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              placeholder={m.product.namePlaceholder}
              aria-label={`${m.product.namePlaceholder} ${i + 1}`}
              maxLength={120}
            />
            <Input
              value={r.price}
              onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))}
              placeholder={m.product.price}
              aria-label={`${m.product.price} ${i + 1}`}
              aria-invalid={Boolean(r.name.trim()) && parsePrice(r.price, currency) === null}
              inputMode="decimal"
              dir="ltr"
              className="w-32 shrink-0 tabular"
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : rs))}
              aria-label={m.common.remove}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <Button variant="ghost" className="self-start" onClick={() => setRows((rs) => [...rs, { name: "", price: "" }])}>
          <Plus className="size-4" aria-hidden />
          {m.menu.addProduct}
        </Button>
      </div>
      <div className="flex justify-end">
        <Button onClick={save} loading={pending} disabled={!filled.length || invalid}>
          {m.common.save}
        </Button>
      </div>
    </div>
  );
}
