"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Calculator, ChefHat, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, Metric, PageHeader, Table } from "@/components/ui/display";
import { Input, Select } from "@/components/ui/form";
import { Dialog } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatNumber, formatPercent } from "@/i18n/format";
import { dishCosting } from "@/lib/finance";
import { formatPrice } from "@/lib/money";
import { cn, pick } from "@/lib/utils";
import type { StockUnit } from "@/lib/supabase/database.types";
import type { CostingRow } from "@/server/finance/data";
import { saveRecipeAction } from "@/server/actions/finance";

/** Below this margin a dish is flagged (food cost above ~40%). */
const LOW_MARGIN = 0.6;

type Ing = { id: string; name_ar: string | null; name_en: string | null; unit: StockUnit; cost_per_unit: number };

export function CostingView({ rows, ingredients, currency }: { rows: CostingRow[]; ingredients: Ing[]; currency: string }) {
  const { locale, messages: m } = useI18n();
  const c = m.costing;
  const router = useRouter();
  const [editing, setEditing] = useState<CostingRow | null>(null);
  const money = (v: number) => formatPrice(v, currency, locale);
  const withRecipe = rows.filter((r) => r.hasRecipe);
  const avgMargin = withRecipe.length ? withRecipe.reduce((s, r) => s + (r.margin ?? 0), 0) / withRecipe.length : null;
  const lowCount = withRecipe.filter((r) => r.margin !== null && r.margin < LOW_MARGIN).length;

  return (
    <div>
      <PageHeader eyebrow={m.nav.sectionFinance} title={c.title} description={c.subtitle} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Metric emphasis className="col-span-2 lg:col-span-1" label={c.recipe} value={`${formatNumber(withRecipe.length, locale)} / ${formatNumber(rows.length, locale)}`} icon={<ChefHat className="size-4" />} sub={fmt(c.summary, { done: withRecipe.length, total: rows.length })} />
        <Metric label={c.margin} value={avgMargin === null ? "—" : formatPercent(avgMargin, locale)} icon={<Calculator className="size-4" />} />
        <Metric label={c.lowMargin} value={formatNumber(lowCount, locale)} tone={lowCount ? "negative" : "plain"} />
      </div>

      {ingredients.length === 0 ? (
        <p className="mt-4 rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning">
          {c.noIngredients}{" "}
          <Link href={`/${locale}/dashboard/inventory`} className="font-semibold underline">
            {m.nav.inventory}
          </Link>
        </p>
      ) : null}

      <Card className="mt-6">
        {rows.length === 0 ? (
          <EmptyState icon={<ChefHat className="size-6" />} title={m.menu.emptyTitle} />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{c.dish}</th>
                <th className="text-end!">{c.price}</th>
                <th className="text-end!">{c.cost}</th>
                <th className="text-end!">{c.profit}</th>
                <th className="text-end!">{c.margin}</th>
                <th className="text-end!">
                  <span className="sr-only">{c.recipe}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="min-w-44">
                    <span className="font-medium">{pick(locale, r.name_ar, r.name_en)}</span>
                    <span className="block text-xs text-muted">
                      {r.hasRecipe ? r.recipe.map((x) => pick(locale, x.name_ar, x.name_en)).join("، ") : c.noRecipe}
                    </span>
                  </td>
                  <td className="text-end tabular">{money(r.price)}</td>
                  <td className="text-end text-ink-soft tabular">{r.hasRecipe ? money(r.cost) : "—"}</td>
                  <td className={cn("text-end font-semibold tabular", r.hasRecipe && r.profit < 0 && "text-danger")}>{r.hasRecipe ? money(r.profit) : "—"}</td>
                  <td className="text-end">
                    {r.hasRecipe && r.margin !== null ? (
                      <Badge tone={r.margin < LOW_MARGIN ? "warning" : "success"}>{formatPercent(r.margin, locale)}</Badge>
                    ) : (
                      <Badge>{c.noRecipe}</Badge>
                    )}
                  </td>
                  <td className="text-end">
                    <Button variant={r.hasRecipe ? "secondary" : "primary"} size="sm" onClick={() => setEditing(r)} disabled={!ingredients.length}>
                      {r.hasRecipe ? c.editRecipe : (
                        <>
                          <Plus className="size-3.5" aria-hidden />
                          {c.recipe}
                        </>
                      )}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <RecipeDialog
        key={editing?.id ?? "closed"}
        row={editing}
        ingredients={ingredients}
        money={money}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function RecipeDialog({
  row,
  ingredients,
  money,
  onOpenChange,
  onSaved,
}: {
  row: CostingRow | null;
  ingredients: Ing[];
  money: (v: number) => string;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const { locale, messages: m } = useI18n();
  const c = m.costing;
  const [items, setItems] = useState<{ ingredient_id: string; quantity: string }[]>(
    row?.recipe.map((r) => ({ ingredient_id: r.ingredient_id, quantity: String(r.quantity) })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!row) return null;
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const parsed = items.map((it) => ({ ...it, q: Number(it.quantity.replace(/,/g, ".")) || 0, ing: byId.get(it.ingredient_id) }));
  const preview = dishCosting(row.price, parsed.filter((p) => p.ing).map((p) => ({ quantity: p.q, cost_per_unit: p.ing!.cost_per_unit })));
  const unused = ingredients.filter((i) => !items.some((it) => it.ingredient_id === i.id));

  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveRecipeAction({
        productId: row.id,
        items: parsed.filter((p) => p.ing && p.q > 0).map((p) => ({ ingredient_id: p.ingredient_id, quantity: p.q })),
      });
      if (!r.ok) return setError(errorText(m, r.error));
      onSaved();
    });

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      size="lg"
      title={fmt(c.recipeTitle, { name: pick(locale, row.name_ar, row.name_en) })}
      description={`${c.price}: ${money(row.price)} · ${c.perServing}`}
      closeLabel={m.common.close}
      footer={
        <>
          <div className="me-auto text-sm">
            <span className="text-muted">{c.cost}: </span>
            <span className="font-semibold tabular">{money(preview.cost)}</span>
            {preview.margin !== null ? (
              <Badge tone={preview.margin < LOW_MARGIN ? "warning" : "success"} className="ms-2">
                {c.margin} {formatPercent(preview.margin, locale)}
              </Badge>
            ) : null}
          </div>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button loading={pending} onClick={save}>
            {m.common.save}
          </Button>
        </>
      }
    >
      {error ? <p role="alert" className="mb-3 text-sm text-danger">{error}</p> : null}
      <ul className="space-y-2">
        {parsed.map((p, idx) => (
          <li key={p.ingredient_id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2 rounded-xl bg-sunken/60 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_8rem_7rem_auto]">
            <span className="truncate font-medium">{p.ing ? pick(locale, p.ing.name_ar, p.ing.name_en) : "—"}</span>
            <div className="relative">
              <Input
                value={items[idx].quantity}
                onChange={(e) => setItems((xs) => xs.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))}
                inputMode="decimal"
                aria-label={`${c.quantity} (${p.ing ? m.inventory.units[p.ing.unit] : ""})`}
                className="h-9 pe-12 tabular"
              />
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted">{p.ing ? m.inventory.units[p.ing.unit] : ""}</span>
            </div>
            <span className="hidden text-end text-sm text-ink-soft tabular sm:block">{p.ing ? money(p.q * p.ing.cost_per_unit) : ""}</span>
            <Button variant="ghost" size="icon" onClick={() => setItems((xs) => xs.filter((_, i) => i !== idx))} aria-label={m.common.delete}>
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      {unused.length ? (
        <div className="mt-3">
          <Select
            value=""
            aria-label={c.addIngredient}
            onChange={(e) => {
              const id = e.target.value;
              if (id) setItems((xs) => [...xs, { ingredient_id: id, quantity: "" }]);
            }}
          >
            <option value="">＋ {c.addIngredient}</option>
            {unused.map((i) => (
              <option key={i.id} value={i.id}>
                {pick(locale, i.name_ar, i.name_en)} ({m.inventory.units[i.unit]})
              </option>
            ))}
          </Select>
        </div>
      ) : null}
    </Dialog>
  );
}
