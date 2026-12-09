"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, Metric, PageHeader } from "@/components/ui/display";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { formatDate } from "@/i18n/format";
import { formatPrice } from "@/lib/money";
import type { ExpenseCategory, ExpenseRow } from "@/lib/supabase/database.types";
import { deleteExpenseAction, saveExpenseAction } from "@/server/actions/finance";
import { ShareList } from "@/features/analytics/charts";

const CATEGORIES: ExpenseCategory[] = ["rent", "salaries", "utilities", "supplies", "marketing", "maintenance", "other"];

function shiftMonth(month: string, delta: number) {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}

export function ExpensesView({ expenses, month, today, currency }: { expenses: ExpenseRow[]; month: string; today: string; currency: string }) {
  const { locale, messages: m } = useI18n();
  const e = m.expenses;
  const router = useRouter();
  const [editing, setEditing] = useState<ExpenseRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<ExpenseRow | null>(null);
  const [pending, start] = useTransition();
  const money = (v: number) => formatPrice(v, currency, locale);
  const total = expenses.reduce((s, x) => s + x.amount, 0);
  const byCategory: Record<string, number> = {};
  for (const x of expenses) byCategory[x.category] = (byCategory[x.category] ?? 0) + x.amount;
  const go = (mo: string) => router.push(`/${locale}/dashboard/expenses?month=${mo}`, { scroll: false });
  const monthLabel = formatDate(`${month}-01T12:00:00Z`, locale, { month: "long", year: "numeric" });

  return (
    <div>
      <PageHeader
        eyebrow={m.nav.sectionFinance}
        title={e.title}
        description={e.subtitle}
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden />
            {e.add}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-xl border border-line bg-surface p-1 shadow-xs">
          <Button variant="ghost" size="icon" onClick={() => go(shiftMonth(month, -1))} aria-label={m.ordersPage.previous}>
            <ChevronLeft className="size-4 rtl:rotate-180" />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold">{monthLabel}</span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => go(shiftMonth(month, 1))}
            disabled={month >= today.slice(0, 7)}
            aria-label={m.ordersPage.next}
          >
            <ChevronRight className="size-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <Card>
            {expenses.length === 0 ? (
              <EmptyState
                icon={<Wallet className="size-6" />}
                title={e.empty}
                action={
                  <Button variant="secondary" onClick={() => setEditing("new")}>
                    <Plus className="size-4" aria-hidden />
                    {e.add}
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-line/80">
                {expenses.map((x) => (
                  <li key={x.id} className="flex items-center gap-4 px-5 py-3.5">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sunken text-xs font-semibold text-ink-soft">
                      {formatDate(`${x.spent_on}T12:00:00Z`, locale, { day: "numeric" })}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{e.categories[x.category]}</p>
                      {x.note ? <p className="truncate text-sm text-muted">{x.note}</p> : null}
                    </div>
                    <span className="font-semibold tabular">{money(x.amount)}</span>
                    <Menu>
                      <MenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={m.common.more}>
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </MenuTrigger>
                      <MenuContent>
                        <MenuItem onSelect={() => setEditing(x)}>
                          <Pencil className="size-4" aria-hidden />
                          {m.common.edit}
                        </MenuItem>
                        <MenuItem destructive onSelect={() => setDeleting(x)}>
                          <Trash2 className="size-4" aria-hidden />
                          {m.common.delete}
                        </MenuItem>
                      </MenuContent>
                    </Menu>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Metric emphasis label={e.total} value={money(total)} icon={<Wallet className="size-4" />} sub={monthLabel} />
          <Card>
            <CardHeader title={m.finance.expenseBreakdown} />
            <div className="p-5">
              <ShareList entries={byCategory} labels={e.categories} />
            </div>
          </Card>
        </div>
      </div>

      <ExpenseDialog
        key={editing === "new" ? "new" : (editing?.id ?? "closed")}
        open={editing !== null}
        expense={editing === "new" ? null : editing}
        defaultDate={month === today.slice(0, 7) ? today : `${month}-01`}
        onOpenChange={(v) => !v && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={e.deleteTitle}
        description={deleting ? `${e.categories[deleting.category]} · ${money(deleting.amount)}` : undefined}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        loading={pending}
        onConfirm={() =>
          start(async () => {
            if (!deleting) return;
            const r = await deleteExpenseAction(deleting.id);
            if (!r.ok) return void toast.error(errorText(m, r.error));
            setDeleting(null);
            router.refresh();
          })
        }
      />
    </div>
  );
}

function ExpenseDialog({
  open,
  expense,
  defaultDate,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  expense: ExpenseRow | null;
  defaultDate: string;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const { messages: m } = useI18n();
  const e = m.expenses;
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "supplies");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [date, setDate] = useState(expense?.spent_on ?? defaultDate);
  const [note, setNote] = useState(expense?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveExpenseAction({ id: expense?.id, category, amount, spent_on: date, note });
      if (!r.ok) return setError(errorText(m, r.error));
      onSaved();
    });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={expense ? e.edit : e.add}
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
        onSubmit={(ev) => {
          ev.preventDefault();
          save();
        }}
      >
        <Field label={e.category}>
          {(id) => (
            <Select id={id} value={category} onChange={(ev) => setCategory(ev.target.value as ExpenseCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {e.categories[c]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={e.amount} error={error}>
          {(id, describedBy, invalid) => (
            <Input id={id} value={amount} onChange={(ev) => setAmount(ev.target.value)} inputMode="decimal" aria-describedby={describedBy} aria-invalid={invalid || undefined} className="tabular" autoFocus />
          )}
        </Field>
        <Field label={e.date}>{(id) => <Input id={id} type="date" value={date} onChange={(ev) => setDate(ev.target.value)} dir="ltr" />}</Field>
        <Field label={e.note} optional optionalLabel={m.common.optional} className="sm:col-span-2">
          {(id) => <Textarea id={id} value={note} onChange={(ev) => setNote(ev.target.value.slice(0, 300))} className="min-h-16" />}
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
