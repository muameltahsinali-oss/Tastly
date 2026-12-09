"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, Boxes, ClipboardCheck, MoreHorizontal, Pencil, Plus, ShoppingCart, Trash2, TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, Metric, PageHeader, Table } from "@/components/ui/display";
import { Field, Input, Select } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatDate, formatNumber } from "@/i18n/format";
import { formatPrice } from "@/lib/money";
import { cn, pick } from "@/lib/utils";
import type { StockMovementRow, StockUnit } from "@/lib/supabase/database.types";
import type { IngredientWithUsage } from "@/server/finance/data";
import {
  adjustStockAction,
  createIngredientAction,
  deleteIngredientAction,
  recordPurchaseAction,
  updateIngredientAction,
} from "@/server/actions/finance";

const UNITS: StockUnit[] = ["kg", "g", "l", "ml", "piece"];
type StockAction = { kind: "purchase" | "count" | "waste"; ingredient: IngredientWithUsage };

export function InventoryView({
  ingredients,
  movements,
  currency,
}: {
  ingredients: IngredientWithUsage[];
  movements: StockMovementRow[];
  currency: string;
}) {
  const { locale, messages: m } = useI18n();
  const t = m.inventory;
  const router = useRouter();
  const [editing, setEditing] = useState<IngredientWithUsage | "new" | null>(null);
  const [stock, setStock] = useState<StockAction | null>(null);
  const [deleting, setDeleting] = useState<IngredientWithUsage | null>(null);
  const [pending, start] = useTransition();
  const money = (v: number) => formatPrice(v, currency, locale);
  const qty = (v: number) => formatNumber(v, locale, { maximumFractionDigits: 3 });
  const unit = (u: string) => t.units[u as StockUnit] ?? u;
  const totalValue = ingredients.reduce((s, i) => s + i.value, 0);
  const low = ingredients.filter((i) => i.low);
  const names = new Map(ingredients.map((i) => [i.id, pick(locale, i.name_ar, i.name_en)]));

  return (
    <div>
      <PageHeader
        eyebrow={m.nav.sectionFinance}
        title={t.title}
        description={t.subtitle}
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden />
            {t.add}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Metric emphasis className="col-span-2 lg:col-span-1" label={t.totalValue} value={money(totalValue)} icon={<Boxes className="size-4" />} />
        <Metric label={t.name} value={formatNumber(ingredients.length, locale)} />
        <Metric
          label={t.low}
          value={formatNumber(low.length, locale)}
          tone={low.length ? "negative" : "plain"}
          icon={<AlertTriangle className="size-4" />}
        />
      </div>

      <Card className="mt-6">
        {ingredients.length === 0 ? (
          <EmptyState
            icon={<Boxes className="size-6" />}
            title={t.empty}
            action={
              <Button onClick={() => setEditing("new")}>
                <Plus className="size-4" aria-hidden />
                {t.add}
              </Button>
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{t.name}</th>
                <th className="text-end!">{t.stock}</th>
                <th className="text-end!">{t.costPerUnit}</th>
                <th className="text-end!">{t.value}</th>
                <th className="text-end!">
                  <span className="sr-only">{m.common.more}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ingredients.map((i) => (
                <tr key={i.id} className={cn(!i.is_active && "opacity-55")}>
                  <td className="min-w-44">
                    <span className="font-medium">{pick(locale, i.name_ar, i.name_en)}</span>
                    <span className="block text-xs text-muted">{i.usedIn ? fmt(t.usedIn, { n: i.usedIn }) : t.unused}</span>
                  </td>
                  <td className="text-end whitespace-nowrap">
                    <span className={cn("font-semibold tabular", i.low && "text-danger", i.stock_qty < 0 && "text-danger")}>{qty(i.stock_qty)}</span>{" "}
                    <span className="text-muted">{unit(i.unit)}</span>
                    {i.low ? (
                      <Badge tone="warning" className="ms-2">
                        {t.low}
                      </Badge>
                    ) : null}
                  </td>
                  <td className="text-end whitespace-nowrap text-ink-soft tabular">
                    {money(i.cost_per_unit)} <span className="text-xs text-muted">/ {unit(i.unit)}</span>
                  </td>
                  <td className="text-end font-semibold whitespace-nowrap tabular">{money(i.value)}</td>
                  <td className="text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Button variant="secondary" size="sm" onClick={() => setStock({ kind: "purchase", ingredient: i })}>
                        <ShoppingCart className="size-3.5" aria-hidden />
                        <span className="hidden sm:inline">{t.purchase}</span>
                      </Button>
                      <Menu>
                        <MenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={m.common.more}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </MenuTrigger>
                        <MenuContent>
                          <MenuItem onSelect={() => setStock({ kind: "count", ingredient: i })}>
                            <ClipboardCheck className="size-4" aria-hidden />
                            {t.count}
                          </MenuItem>
                          <MenuItem onSelect={() => setStock({ kind: "waste", ingredient: i })}>
                            <TrendingDown className="size-4" aria-hidden />
                            {t.waste}
                          </MenuItem>
                          <MenuItem onSelect={() => setEditing(i)}>
                            <Pencil className="size-4" aria-hidden />
                            {m.common.edit}
                          </MenuItem>
                          <MenuItem destructive onSelect={() => setDeleting(i)}>
                            <Trash2 className="size-4" aria-hidden />
                            {m.common.delete}
                          </MenuItem>
                        </MenuContent>
                      </Menu>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {movements.length ? (
        <Card className="mt-6">
          <CardHeader title={t.movements} />
          <ul className="divide-y divide-line/80">
            {movements.map((mv) => (
              <li key={mv.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <Badge tone={mv.type === "purchase" ? "success" : mv.type === "sale" ? "neutral" : mv.type === "waste" ? "danger" : mv.type === "return" ? "info" : "saffron"}>
                  {t.movementTypes[mv.type]}
                </Badge>
                <span className="min-w-0 flex-1 truncate">
                  {names.get(mv.ingredient_id) ?? "—"}
                  {mv.note ? <span className="text-muted"> · {mv.note}</span> : null}
                </span>
                <span className={cn("font-semibold tabular", mv.quantity < 0 ? "text-danger" : "text-success")} dir="ltr">
                  {mv.quantity > 0 ? "+" : ""}
                  {qty(mv.quantity)}
                </span>
                <span className="hidden w-32 text-end text-xs text-muted sm:block">
                  {formatDate(mv.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <IngredientDialog
        key={editing === "new" ? "ing-new" : `ing-${editing?.id ?? "closed"}`}
        open={editing !== null}
        ingredient={editing === "new" ? null : editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />
      <StockDialog
        key={stock ? `stock-${stock.kind}-${stock.ingredient.id}` : "stock-closed"}
        action={stock}
        currency={currency}
        onOpenChange={(v) => !v && setStock(null)}
        onSaved={() => {
          setStock(null);
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={t.deleteTitle}
        description={t.deleteBody}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!deleting) return;
            const r = await deleteIngredientAction(deleting.id);
            if (!r.ok) return void toast.error(errorText(m, r.error));
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}

function IngredientDialog({
  open,
  ingredient,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  ingredient: IngredientWithUsage | null;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const { messages: m } = useI18n();
  const t = m.inventory;
  const [nameAr, setNameAr] = useState(ingredient?.name_ar ?? "");
  const [nameEn, setNameEn] = useState(ingredient?.name_en ?? "");
  const [unit, setUnit] = useState<StockUnit>(ingredient?.unit ?? "kg");
  const [lowAt, setLowAt] = useState(ingredient ? String(ingredient.low_stock_threshold || "") : "");
  const [opening, setOpening] = useState("");
  const [cost, setCost] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      const base = { name_ar: nameAr, name_en: nameEn, unit, low_stock_threshold: lowAt || 0 };
      const r = ingredient
        ? await updateIngredientAction({ id: ingredient.id, ...base })
        : await createIngredientAction({ ...base, opening_qty: opening || 0, cost_per_unit: cost || 0 });
      if (!r.ok) return setError(errorText(m, r.error));
      onSaved();
    });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={ingredient ? t.edit : t.add}
      closeLabel={m.common.close}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button loading={pending} onClick={save}>
            {m.common.save}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {error ? <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p> : null}
        <Field label={`${t.name} (عربي)`}>{(id) => <Input id={id} value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" autoFocus />}</Field>
        <Field label={`${t.name} (English)`}>{(id) => <Input id={id} value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />}</Field>
        <Field label={t.unit}>
          {(id) => (
            <Select id={id} value={unit} onChange={(e) => setUnit(e.target.value as StockUnit)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {t.units[u]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t.lowAt} optional optionalLabel={m.common.optional}>
          {(id) => <Input id={id} value={lowAt} onChange={(e) => setLowAt(e.target.value)} inputMode="decimal" className="tabular" />}
        </Field>
        {!ingredient ? (
          <>
            <Field label={`${t.openingQty} (${t.units[unit]})`} optional optionalLabel={m.common.optional}>
              {(id) => <Input id={id} value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="decimal" className="tabular" />}
            </Field>
            <Field label={`${t.openingCost} / ${t.units[unit]}`} optional optionalLabel={m.common.optional}>
              {(id) => <Input id={id} value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" className="tabular" />}
            </Field>
          </>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

function StockDialog({
  action,
  currency,
  onOpenChange,
  onSaved,
}: {
  action: StockAction | null;
  currency: string;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const { locale, messages: m } = useI18n();
  const t = m.inventory;
  const [quantity, setQuantity] = useState(action?.kind === "count" ? String(action.ingredient.stock_qty) : "");
  const [total, setTotal] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!action) return null;
  const i = action.ingredient;
  const name = pick(locale, i.name_ar, i.name_en);
  const u = t.units[i.unit];
  const title = fmt(action.kind === "purchase" ? t.purchaseTitle : action.kind === "count" ? t.countTitle : t.wasteTitle, { name });

  const save = () =>
    start(async () => {
      setError(null);
      const r =
        action.kind === "purchase"
          ? await recordPurchaseAction({ ingredientId: i.id, quantity, totalCost: total, note })
          : await adjustStockAction({ ingredientId: i.id, mode: action.kind, quantity, currentQty: i.stock_qty, note });
      if (!r.ok) return setError(errorText(m, r.error));
      toast.success(title);
      onSaved();
    });

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      title={title}
      description={`${t.stock}: ${formatNumber(i.stock_qty, locale, { maximumFractionDigits: 3 })} ${u}`}
      closeLabel={m.common.close}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button loading={pending} onClick={save}>
            {m.common.save}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {error ? <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p> : null}
        <Field label={`${action.kind === "purchase" ? t.purchaseQty : action.kind === "count" ? t.countQty : t.wasteQty} (${u})`}>
          {(id) => <Input id={id} value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" className="tabular" autoFocus />}
        </Field>
        {action.kind === "purchase" ? (
          <Field label={t.purchaseTotal} hint={total && Number(quantity) > 0 ? `≈ ${formatPrice(Number(total.replace(/,/g, "")) / Number(quantity), currency, locale)} / ${u}` : undefined}>
            {(id, describedBy) => <Input id={id} value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" className="tabular" aria-describedby={describedBy} />}
          </Field>
        ) : null}
        <Field label={m.expenses.note} optional optionalLabel={m.common.optional} className="sm:col-span-2">
          {(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} />}
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
