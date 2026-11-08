"use client";

import { useMemo, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { cn } from "@/lib/utils";

/*
 * Chart primitives (dataviz method): single brand hue (validated: contrast ≥3:1 on surface),
 * ≤24px columns with 4px rounded data-ends square at the baseline, hairline solid gridlines,
 * text in ink tokens (never the data color), hover tooltips, and a table view for a11y.
 */

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function compact(n: number, locale: "ar" | "en") {
  return formatNumber(n, locale, n >= 10_000 ? { notation: "compact", maximumFractionDigits: 1 } : undefined);
}

export function DailyColumns({
  data,
  valueKey,
  label,
  secondaryKey,
  secondaryLabel,
}: {
  data: { day: string; [k: string]: number | string }[];
  valueKey: string;
  label: string;
  secondaryKey?: string;
  secondaryLabel?: string;
}) {
  const { locale, messages: m } = useI18n();
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const values = data.map((d) => Number(d[valueKey]) || 0);
  const max = niceMax(Math.max(...values, 0));
  const H = 180;
  const ticks = [0, max / 2, max];
  const many = data.length > 14;

  return (
    <div>
      <div className="flex justify-end">
        <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
          {showTable ? <BarChart3 className="size-3.5" aria-hidden /> : <Table2 className="size-3.5" aria-hidden />}
          {showTable ? (locale === "ar" ? "عرض الرسم" : "Chart view") : locale === "ar" ? "عرض الجدول" : "Table view"}
        </button>
      </div>
      {showTable ? (
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-start text-xs text-muted">
              <tr>
                <th className="py-1.5 text-start font-medium">{locale === "ar" ? "اليوم" : "Day"}</th>
                <th className="py-1.5 text-end font-medium">{label}</th>
                {secondaryKey ? <th className="py-1.5 text-end font-medium">{secondaryLabel}</th> : null}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-1.5">{formatDate(`${d.day}T12:00:00Z`, locale)}</td>
                  <td className="py-1.5 text-end tabular">{formatNumber(Number(d[valueKey]), locale)}</td>
                  {secondaryKey ? <td className="py-1.5 text-end tabular">{formatNumber(Number(d[secondaryKey]), locale)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-2 flex gap-2" dir="ltr">
          <div className="relative w-10 shrink-0 text-end text-[11px] text-muted tabular" style={{ height: H }} aria-hidden>
            {ticks.map((t) => (
              <span key={t} className="absolute end-0 -translate-y-1/2" style={{ top: H - (t / max) * H }}>
                {compact(t, locale)}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="absolute inset-x-0 top-0" style={{ height: H }} aria-hidden>
              {ticks.map((t) => (
                <div key={t} className="absolute inset-x-0 h-px bg-line" style={{ top: H - (t / max) * H }} />
              ))}
            </div>
            <div
              className={cn("relative flex items-end", many ? "gap-0.5" : "gap-[2px]")}
              style={{ height: H, flexDirection: locale === "ar" ? "row-reverse" : "row" }}
              role="img"
              aria-label={`${label}: ${data.map((d) => `${d.day} ${d[valueKey]}`).join(", ")}`}
              onMouseLeave={() => setHover(null)}
            >
              {data.map((d, i) => {
                const v = Number(d[valueKey]) || 0;
                const h = max ? (v / max) * H : 0;
                return (
                  <div
                    key={d.day}
                    className="relative flex h-full flex-1 items-end justify-center"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    tabIndex={0}
                    aria-label={`${formatDate(`${d.day}T12:00:00Z`, locale)}: ${formatNumber(v, locale)}`}
                  >
                    {hover === i ? <div className="absolute inset-y-0 w-full rounded-sm bg-sunken" aria-hidden /> : null}
                    <div
                      className="relative w-full max-w-6 rounded-t-[4px] bg-brand transition-opacity"
                      style={{ height: Math.max(v ? 2 : 0, h), opacity: hover === null || hover === i ? 1 : 0.55 }}
                    />
                  </div>
                );
              })}
            </div>
            {hover !== null ? (
              <div
                className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-md"
                style={{
                  left: `${(((locale === "ar" ? data.length - 1 - hover : hover) + 0.5) / data.length) * 100}%`,
                }}
                dir={locale === "ar" ? "rtl" : "ltr"}
              >
                <p className="font-semibold">{formatDate(`${data[hover].day}T12:00:00Z`, locale, { weekday: "short", day: "numeric", month: "short", dateStyle: undefined })}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-ink-soft">
                  <span className="size-2 rounded-full bg-brand" aria-hidden />
                  {label}: <span className="font-medium text-ink tabular">{formatNumber(Number(data[hover][valueKey]), locale)}</span>
                </p>
                {secondaryKey ? (
                  <p className="mt-0.5 text-ink-soft">
                    {secondaryLabel}: <span className="font-medium text-ink tabular">{formatNumber(Number(data[hover][secondaryKey]), locale)}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="mt-2 flex justify-between text-[11px] text-muted" style={{ flexDirection: locale === "ar" ? "row-reverse" : "row" }} aria-hidden>
              <span>{formatDate(`${data[0]?.day}T12:00:00Z`, locale, { day: "numeric", month: "short", dateStyle: undefined })}</span>
              {data.length > 2 ? (
                <span>{formatDate(`${data[Math.floor(data.length / 2)]?.day}T12:00:00Z`, locale, { day: "numeric", month: "short", dateStyle: undefined })}</span>
              ) : null}
              <span>{formatDate(`${data[data.length - 1]?.day}T12:00:00Z`, locale, { day: "numeric", month: "short", dateStyle: undefined })}</span>
            </div>
          </div>
        </div>
      )}
      <p className="sr-only">{m.analytics.traffic}</p>
    </div>
  );
}

/** Ranked horizontal bars; value at the bar tip; names in ink. */
export function RankedBars({
  items,
  valueLabel,
  empty,
}: {
  items: { id: string; name: string; value: number; hint?: string }[];
  valueLabel: (v: number) => string;
  empty: string;
}) {
  const max = useMemo(() => Math.max(...items.map((i) => i.value), 1), [items]);
  if (!items.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((i) => (
        <li key={i.id} title={`${i.name}: ${valueLabel(i.value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{i.name}</span>
            <span className="shrink-0 text-xs text-ink-soft tabular">
              {valueLabel(i.value)}
              {i.hint ? <span className="ms-1.5 text-muted">{i.hint}</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-sunken">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(i.value ? 2 : 0, (i.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Part-to-whole as labeled rows (identity is in the label text, never color alone). */
export function ShareList({ entries, labels }: { entries: Record<string, number>; labels: Record<string, string> }) {
  const { locale, messages: m } = useI18n();
  const total = Object.values(entries).reduce((s, v) => s + v, 0);
  const rows = Object.entries(entries).sort((a, b) => b[1] - a[1]);
  if (!total) return <p className="py-4 text-center text-sm text-muted">{m.analytics.noData}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map(([k, v]) => (
        <li key={k}>
          <div className="flex justify-between text-sm">
            <span>{labels[k] ?? k}</span>
            <span className="text-ink-soft tabular">
              {formatNumber(v / total, locale, { style: "percent", maximumFractionDigits: 0 })}
              <span className="ms-1.5 text-xs text-muted">({formatNumber(v, locale)})</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-sunken">
            <div className="h-1.5 rounded-full bg-ink/70" style={{ width: `${(v / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
