"use client";

import Link from "next/link";
import { AlertTriangle, Banknote, Info, Receipt, TrendingUp, Wallet } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Metric, PageHeader, Table } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { fmt, formatNumber, formatPercent } from "@/i18n/format";
import { formatPrice } from "@/lib/money";
import { cn, pick } from "@/lib/utils";
import type { FinanceSummary } from "@/lib/finance";
import { DailyColumns, ShareList } from "@/features/analytics/charts";
import { RangeFilter } from "@/features/analytics/range-filter";

export type LowStockItem = { id: string; name_ar: string | null; name_en: string | null; stock_qty: number; unit: string };

export function FinanceView({ data, currency, lowStock }: { data: FinanceSummary; currency: string; lowStock: LowStockItem[] }) {
  const { locale, messages: m } = useI18n();
  const f = m.finance;
  const money = (v: number) => formatPrice(v, currency, locale);
  const pct = (v: number | null) => (v === null ? "—" : formatPercent(v, locale, 0));
  const base = `/${locale}/dashboard`;
  const hasActivity = data.revenue > 0 || data.expenses > 0;

  return (
    <div>
      <PageHeader eyebrow={m.nav.sectionFinance} title={f.title} description={f.subtitle} actions={<RangeFilter range={data.range} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label={f.revenue} value={money(data.revenue)} icon={<Banknote className="size-4" />} sub={fmt(m.finance.orders + ": {n}", { n: formatNumber(data.orders, locale) })} />
        <Metric
          label={f.grossProfit}
          value={money(data.grossProfit)}
          icon={<TrendingUp className="size-4" />}
          tone={data.grossProfit < 0 ? "negative" : "plain"}
          sub={data.grossMargin === null ? undefined : fmt(f.margin, { pct: pct(data.grossMargin) })}
        />
        <Metric label={f.expenses} value={money(data.expenses)} icon={<Wallet className="size-4" />} />
        <Metric
          emphasis
          label={f.netProfit}
          value={money(data.netProfit)}
          icon={<Receipt className="size-4" />}
          sub={data.netMargin === null ? undefined : fmt(f.margin, { pct: pct(data.netMargin) })}
        />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-line bg-line sm:grid-cols-4">
        {[
          [f.orders, formatNumber(data.orders, locale)],
          [f.averageTicket, data.averageTicket === null ? "—" : money(data.averageTicket)],
          [f.discounts, money(data.discounts)],
          [f.cancelled, formatNumber(data.cancelled, locale)],
        ].map(([label, value]) => (
          <div key={label} className="bg-surface px-4 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-0.5 font-semibold tabular">{value}</dd>
          </div>
        ))}
      </dl>

      {!hasActivity ? (
        <Card className="mt-6">
          <EmptyState icon={<TrendingUp className="size-6" />} title={f.noSales} body={f.howItWorks} />
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
            <Card>
              <CardHeader title={f.daily} />
              <div className="p-5">
                <DailyColumns data={data.series} valueKey="revenue" label={f.revenue} secondaryKey="profit" secondaryLabel={f.grossProfit} />
              </div>
            </Card>
            <Card>
              <CardHeader title={f.byProduct} />
              {data.products.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted">{f.noSales}</p>
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <th>{m.costing.dish}</th>
                      <th className="text-end!">{f.quantity}</th>
                      <th className="text-end!">{f.revenue}</th>
                      <th className="text-end!">{f.cost}</th>
                      <th className="text-end!">{f.profit}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.products.slice(0, 15).map((p, i) => (
                      <tr key={p.id ?? i}>
                        <td className="max-w-56">
                          <span className="block truncate font-medium">{pick(locale, p.name_ar, p.name_en)}</span>
                          {!p.costKnown ? (
                            <Link href={`${base}/costing`} className="text-xs text-warning hover:underline" title={f.noCostHint}>
                              {f.noCost}
                            </Link>
                          ) : p.margin !== null ? (
                            <span className="text-xs text-muted">{fmt(f.margin, { pct: pct(p.margin) })}</span>
                          ) : null}
                        </td>
                        <td className="text-end tabular">{formatNumber(p.quantity, locale)}</td>
                        <td className="text-end tabular">{money(p.revenue)}</td>
                        <td className="text-end text-muted tabular">{p.costKnown ? money(p.cost) : "—"}</td>
                        <td className={cn("text-end font-semibold tabular", p.profit < 0 && "text-danger")}>{money(p.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <Card>
              <CardHeader title={f.statement} />
              <dl className="px-5 py-3 text-sm">
                <StatementRow label={m.pos.subtotal} value={money(data.grossSales)} />
                <StatementRow label={f.discounts} value={`− ${money(data.discounts)}`} muted />
                <StatementRow label={f.revenue} value={money(data.revenue)} strong />
                <StatementRow label={f.cogs} value={`− ${money(data.cogs)}`} muted />
                <StatementRow label={f.grossProfit} value={money(data.grossProfit)} strong />
                <StatementRow label={f.expenses} value={`− ${money(data.expenses)}`} muted />
                <div className="mt-2 flex items-baseline justify-between rounded-xl bg-ember px-3.5 py-3 text-[#fbf3e6]">
                  <dt className="font-semibold">{f.netProfit}</dt>
                  <dd className={cn("text-lg font-semibold tabular", data.netProfit < 0 && "text-[#ffb4a8]")}>{money(data.netProfit)}</dd>
                </div>
              </dl>
            </Card>

            {lowStock.length ? (
              <Card>
                <CardHeader
                  title={
                    <span className="inline-flex items-center gap-2">
                      <AlertTriangle className="size-4 text-warning" aria-hidden />
                      {f.lowStock}
                    </span>
                  }
                  action={
                    <Link href={`${base}/inventory`} className="text-sm font-medium text-brand hover:underline">
                      {m.nav.inventory}
                    </Link>
                  }
                />
                <ul className="divide-y divide-line/80 px-5 py-1">
                  {lowStock.slice(0, 6).map((i) => (
                    <li key={i.id} className="flex items-center justify-between py-2.5 text-sm">
                      <span className="truncate">{pick(locale, i.name_ar, i.name_en)}</span>
                      <Badge tone="warning">
                        {formatNumber(i.stock_qty, locale, { maximumFractionDigits: 2 })} {m.inventory.units[i.unit as keyof typeof m.inventory.units] ?? i.unit}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            <Card>
              <CardHeader title={f.paymentMethods} />
              <div className="p-5">
                <ShareList entries={data.paymentMethods} labels={m.pos.method} />
              </div>
            </Card>
            <Card>
              <CardHeader title={f.expenseBreakdown} />
              <div className="p-5">
                <ShareList
                  entries={Object.fromEntries(data.expensesByCategory.map((e) => [e.category, e.amount]))}
                  labels={m.expenses.categories}
                />
              </div>
            </Card>
          </div>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {f.howItWorks}
      </p>
    </div>
  );
}

function StatementRow({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between py-2", strong && "border-t border-line font-semibold")}>
      <dt className={cn(muted && "text-muted")}>{label}</dt>
      <dd className={cn("tabular", muted && "text-muted")}>{value}</dd>
    </div>
  );
}
