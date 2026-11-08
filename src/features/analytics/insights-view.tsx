"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Lightbulb, ListChecks, Sparkles, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatDate, formatNumber } from "@/i18n/format";
import { MIN_VIEWS_FOR_INSIGHTS, type DateRange } from "@/lib/analytics";
import type { InsightReport } from "@/lib/ai/insights";
import { generateInsightsAction } from "@/server/actions/insights";
import type { StoredInsight } from "@/server/analytics/insights";
import { RangeFilter } from "./range-filter";

export function InsightsView({
  range,
  menuViews,
  history,
  aiConfigured,
}: {
  range: DateRange;
  menuViews: number;
  history: StoredInsight[];
  aiConfigured: boolean;
}) {
  const { locale, messages: m } = useI18n();
  const t = m.insights;
  const [reports, setReports] = useState(history);
  const [current, setCurrent] = useState<StoredInsight | null>(history[0] ?? null);
  const [pending, start] = useTransition();
  const enough = menuViews >= MIN_VIEWS_FOR_INSIGHTS;

  function generate() {
    start(async () => {
      const r = await generateInsightsAction({ range: range.key, from: range.from, to: range.to, locale });
      if (!r.ok) return void toast.error(r.error === "insufficientData" ? t.insufficient : errorText(m, r.error));
      setReports((rs) => [r.data, ...rs]);
      setCurrent(r.data);
    });
  }

  return (
    <div>
      <PageHeader
        title={t.title}
        description={t.subtitle}
        actions={
          aiConfigured ? (
            <Button onClick={generate} loading={pending} disabled={!enough}>
              <Sparkles className="size-4" aria-hidden />
              {pending ? t.generating : current ? t.regenerate : t.generate}
            </Button>
          ) : null
        }
      />
      <div className="mb-6">
        <RangeFilter range={range} />
      </div>
      {!aiConfigured ? <Alert tone="warning">{m.errors.aiNotConfigured}</Alert> : null}
      {!enough ? (
        <Alert tone="info" title={t.insufficient} className="mb-6">
          {fmt(t.insufficientBody, { min: MIN_VIEWS_FOR_INSIGHTS, count: formatNumber(menuViews, locale) })}
        </Alert>
      ) : null}

      {current ? (
        <ReportView report={current} />
      ) : (
        <Card>
          <EmptyState icon={<Sparkles className="size-5" />} title={t.title} body={t.subtitle} />
        </Card>
      )}

      {reports.length > 1 ? (
        <div className="mt-8">
          <h2 className="mb-2 text-sm font-semibold">{t.history}</h2>
          <ul className="flex flex-wrap gap-2">
            {reports.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setCurrent(r)}
                  aria-pressed={current?.id === r.id}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-xs aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {formatDate(r.period_from, locale)} – {formatDate(r.period_to, locale)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="mt-6 text-xs text-muted">{t.disclaimer}</p>
    </div>
  );
}

function ReportView({ report }: { report: StoredInsight }) {
  const { locale, messages: m } = useI18n();
  const t = m.insights;
  const r: InsightReport = report.report;
  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="brand">
            {formatDate(report.period_from, locale)} – {formatDate(report.period_to, locale)}
          </Badge>
          <span className="text-xs text-muted">{fmt(t.generatedAt, { date: formatDate(report.created_at, locale, { timeStyle: "short" }) })}</span>
        </div>
        {r.summary ? <p className="mt-3 text-[15px] leading-relaxed">{r.summary}</p> : null}
        {r.comparison ? (
          <p className="mt-3 flex items-start gap-2 rounded-md bg-canvas px-3 py-2 text-sm text-ink-soft">
            <TrendingUp className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="font-medium text-ink">{t.comparison}: </span>
              {r.comparison}
            </span>
          </p>
        ) : null}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <PointList title={t.keyFindings} icon={<Lightbulb className="size-4" />} points={r.key_findings} />
        <PointList title={t.opportunities} icon={<TrendingUp className="size-4" />} points={r.opportunities} />
        <PointList title={t.warnings} icon={<AlertTriangle className="size-4" />} points={r.warnings} />
        <Card>
          <CardHeader title={<span className="inline-flex items-center gap-2"><ListChecks className="size-4" aria-hidden />{t.actions}</span>} />
          <ol className="flex flex-col gap-3 p-5">
            {r.actions.map((a, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{i + 1}</span>
                <div>
                  <p className="font-medium">{a.title}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">{a.detail}</p>
                  {a.evidence ? <p className="mt-1 text-xs text-muted">{t.evidence}: {a.evidence}</p> : null}
                </div>
              </li>
            ))}
            {!r.actions.length ? <li className="text-sm text-muted">—</li> : null}
          </ol>
        </Card>
      </div>
    </div>
  );
}

function PointList({ title, icon, points }: { title: string; icon: React.ReactNode; points: InsightReport["key_findings"] }) {
  const { messages: m } = useI18n();
  const t = m.insights;
  return (
    <Card>
      <CardHeader title={<span className="inline-flex items-center gap-2">{icon}{title}</span>} />
      <ul className="flex flex-col gap-4 p-5">
        {points.map((p, i) => (
          <li key={i}>
            <div className="flex items-start gap-2">
              <Badge tone={p.kind === "fact" ? "success" : "info"} className="mt-0.5 shrink-0">
                {p.kind === "fact" ? t.fact : t.hypothesis}
              </Badge>
              <p className="text-sm leading-relaxed">{p.text}</p>
            </div>
            {p.evidence ? <p className="mt-1 ps-1 text-xs text-muted">{t.evidence}: {p.evidence}</p> : null}
          </li>
        ))}
        {!points.length ? <li className="text-sm text-muted">—</li> : null}
      </ul>
    </Card>
  );
}
