"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CheckCircle2, Circle, ImageUp, Mic, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatNumber } from "@/i18n/format";
import type { Dashboard } from "@/lib/analytics";
import { setPublishedAction } from "@/server/actions/restaurant";
import { StatTile } from "@/features/analytics/analytics-view";
import { DailyColumns, RankedBars } from "@/features/analytics/charts";

export function Overview({
  name,
  restaurantName,
  published,
  counts,
  checklist,
  data,
}: {
  name: string;
  restaurantName: string;
  published: boolean;
  counts: { products: number; categories: number };
  checklist: { key: keyof ReturnType<typeof useI18n>["messages"]["overview"]["checklist"]; done: boolean; href: string }[];
  data: Dashboard;
}) {
  const { locale, messages: m } = useI18n();
  const o = m.overview;
  const router = useRouter();
  const [pending, start] = useTransition();
  const base = `/${locale}/dashboard`;
  const remaining = checklist.filter((c) => !c.done);

  return (
    <div>
      <PageHeader
        title={fmt(o.greeting, { name: name.split(" ")[0] || name })}
        description={fmt(o.subtitle, { restaurant: restaurantName })}
        actions={
          <>
            <Badge tone={published ? "success" : "warning"}>{published ? o.live : o.draft}</Badge>
            <Button
              variant={published ? "secondary" : "primary"}
              loading={pending}
              onClick={() =>
                start(async () => {
                  const r = await setPublishedAction({ published: !published });
                  if (!r.ok) return void toast.error(errorText(m, r.error));
                  router.refresh();
                })
              }
            >
              {published ? o.unpublish : o.publish}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={o.viewsWeek} value={formatNumber(data.kpis.menuViews.current, locale)} delta={data.kpis.menuViews} />
        <StatTile label={o.visitorsWeek} value={formatNumber(data.kpis.visitors.current, locale)} delta={data.kpis.visitors} />
        <StatTile label={o.products} value={formatNumber(counts.products, locale)} />
        <StatTile label={o.categories} value={formatNumber(counts.categories, locale)} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader title={m.analytics.traffic} action={<Link className="text-sm font-medium text-brand hover:underline" href={`${base}/analytics`}>{m.nav.analytics}</Link>} />
            <div className="p-5">
              {data.kpis.menuViews.current ? (
                <DailyColumns data={data.series} valueKey="menu_views" label={m.analytics.menuViews} />
              ) : (
                <p className="py-8 text-center text-sm text-muted">{o.noData}</p>
              )}
            </div>
          </Card>
          <Card>
            <CardHeader title={o.topProducts} />
            <div className="p-5">
              <RankedBars
                items={data.topProducts.slice(0, 5).map((p) => ({ id: p.id, name: p.name, value: p.views }))}
                valueLabel={(v) => fmt(m.analytics.views, { count: formatNumber(v, locale) })}
                empty={o.noData}
              />
            </div>
          </Card>
        </div>
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader title={o.quickActions} />
            <div className="grid gap-2 p-4">
              <Button asChild variant="secondary" className="justify-start">
                <Link href={`${base}/menu`}>
                  <Plus className="size-4" aria-hidden />
                  {o.addProduct}
                </Link>
              </Button>
              <Button asChild variant="secondary" className="justify-start">
                <Link href={`${base}/import?tab=voice`}>
                  <Mic className="size-4" aria-hidden />
                  {o.voiceAdd}
                </Link>
              </Button>
              <Button asChild variant="secondary" className="justify-start">
                <Link href={`${base}/import?tab=image`}>
                  <ImageUp className="size-4" aria-hidden />
                  {o.photoImport}
                </Link>
              </Button>
            </div>
          </Card>
          {remaining.length ? (
            <Card>
              <CardHeader title={o.checklistTitle} description={`${checklist.length - remaining.length}/${checklist.length}`} />
              <ul className="flex flex-col p-2">
                {checklist.map((c) => (
                  <li key={c.key}>
                    <Link href={c.href} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-sunken">
                      {c.done ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Circle className="size-4 text-line-strong" aria-hidden />}
                      <span className={c.done ? "text-muted line-through" : ""}>{o.checklist[c.key]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
