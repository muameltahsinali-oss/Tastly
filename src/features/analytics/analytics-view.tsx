"use client";

import { ArrowDownRight, ArrowUpRight, Info } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { fmt, formatNumber, formatPercent } from "@/i18n/format";
import { cn } from "@/lib/utils";
import type { Dashboard, Delta } from "@/lib/analytics";
import { DailyColumns, RankedBars, ShareList } from "./charts";
import { RangeFilter } from "./range-filter";

export function StatTile({ label, value, delta, hint }: { label: string; value: string; delta?: Delta | null; hint?: string }) {
  const { locale, messages: m } = useI18n();
  const change = delta?.change ?? null;
  return (
    <Card className="p-4 sm:p-5">
      <p className="flex items-center gap-1 text-[13px] font-medium text-muted">
        {label}
        {hint ? (
          <span title={hint} className="inline-flex">
            <Info className="size-3.5" aria-label={hint} />
          </span>
        ) : null}
      </p>
      <p className="mt-2 text-[26px] leading-none font-semibold tracking-tight tabular sm:text-[28px]">{value}</p>
      {delta !== undefined ? (
        <p className="mt-2 flex items-center gap-1 text-xs">
          {change === null ? (
            <span className="text-muted">{m.analytics.notEnoughData}</span>
          ) : (
            <>
              <span className={cn("inline-flex items-center gap-0.5 font-medium", change >= 0 ? "text-success" : "text-danger")}>
                {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                {formatPercent(Math.abs(change), locale)}
              </span>
              <span className="text-muted">{m.analytics.vsPrevious}</span>
            </>
          )}
        </p>
      ) : null}
    </Card>
  );
}

export function AnalyticsView({ data, timezone }: { data: Dashboard; timezone: string }) {
  const { locale, messages: m } = useI18n();
  const a = m.analytics;
  const k = data.kpis;
  const n = (v: number) => formatNumber(v, locale);
  const empty = k.menuViews.current === 0;

  return (
    <div>
      <PageHeader title={a.title} description={fmt(a.subtitle, { tz: timezone })} />
      <div className="mb-6">
        <RangeFilter range={data.range} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={a.menuViews} value={n(k.menuViews.current)} delta={k.menuViews} />
        <StatTile label={a.visitors} value={n(k.visitors.current)} delta={k.visitors} />
        <StatTile label={a.productViews} value={n(k.productViews.current)} delta={k.productViews} />
        <StatTile
          label={a.engagement}
          hint={a.engagementHint}
          value={k.engagementRate.current === null ? "—" : formatPercent(k.engagementRate.current, locale)}
        />
      </div>

      {empty ? (
        <Card className="mt-6 p-10 text-center text-sm text-muted">{a.noData}</Card>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title={a.traffic} description={`${a.menuViews} · ${k.qrShare !== null ? `${formatPercent(k.qrShare, locale)} ${a.qrShare}` : ""}`} />
            <div className="p-5">
              <DailyColumns data={data.series} valueKey="menu_views" label={a.menuViews} secondaryKey="visitors" secondaryLabel={a.visitors} />
            </div>
          </Card>
          <Card>
            <CardHeader title={a.sources} />
            <div className="p-5">
              <ShareList entries={data.sources} labels={a.sourceLabels} />
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title={a.topProducts} />
            <div className="p-5">
              <RankedBars
                items={data.topProducts.map((p) => ({ id: p.id, name: p.name, value: p.views, hint: formatPercent(p.share, locale) }))}
                valueLabel={(v) => fmt(a.views, { count: n(v) })}
                empty={a.noData}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title={a.leastProducts} />
            <div className="p-5">
              <RankedBars items={data.leastProducts.map((p) => ({ id: p.id, name: p.name, value: p.views }))} valueLabel={(v) => fmt(a.views, { count: n(v) })} empty={a.noData} />
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title={a.categories} />
            <div className="p-5">
              <RankedBars
                items={data.categories.map((c) => ({ id: c.id, name: c.name, value: c.productViews, hint: `${m.nav.menu}: ${n(c.views)}` }))}
                valueLabel={(v) => fmt(a.views, { count: n(v) })}
                empty={a.noData}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title={a.searches} />
            <div className="p-5">
              {data.searches.length ? (
                <ul className="flex flex-col divide-y divide-line text-sm">
                  {data.searches.map((s) => (
                    <li key={s.query} className="flex justify-between gap-3 py-2">
                      <span className="truncate">{s.query}</span>
                      <span className="text-ink-soft tabular">{n(s.count)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-center text-sm text-muted">{a.noSearches}</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title={a.languages} />
            <div className="p-5">
              <ShareList entries={data.locales} labels={{ ar: m.common.arabic, en: m.common.english }} />
            </div>
          </Card>
          <Card>
            <CardHeader title={a.devices} />
            <div className="p-5">
              <ShareList entries={data.devices} labels={a.deviceLabels} />
            </div>
          </Card>
          <Card>
            <CardHeader title={a.whatsappOrders} description={a.whatsappOrdersHint} />
            <div className="p-5">
              <p className="text-3xl font-semibold tabular">{n(k.whatsappOrders)}</p>
            </div>
          </Card>
        </div>
      )}
      <p className="mt-6 text-xs text-muted">{a.noRevenue}</p>
    </div>
  );
}
