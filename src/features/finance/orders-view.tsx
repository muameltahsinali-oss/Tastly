"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, MonitorSmartphone, QrCode, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Table, type BadgeTone } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { fmt, formatDate } from "@/i18n/format";
import { formatPrice } from "@/lib/money";
import { pick } from "@/lib/utils";
import type { OrderStatus } from "@/lib/supabase/database.types";
import type { OrderHistoryRow } from "@/server/finance/data";

const statusTone: Record<OrderStatus, BadgeTone> = {
  new: "brand",
  preparing: "saffron",
  ready: "info",
  completed: "success",
  cancelled: "danger",
};

export function OrdersView({
  orders,
  total,
  page,
  pageSize,
  currency,
  slug,
}: {
  orders: OrderHistoryRow[];
  total: number;
  page: number;
  pageSize: number;
  currency: string;
  slug: string;
}) {
  const { locale, messages: m } = useI18n();
  const o = m.ordersPage;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const money = (v: number) => formatPrice(v, currency, locale);
  const href = (p: number) => `/${locale}/dashboard/orders${p ? `?page=${p}` : ""}`;

  return (
    <div>
      <PageHeader
        eyebrow={m.nav.sectionSales}
        title={o.title}
        description={o.subtitle}
        actions={
          <Button asChild>
            <a href={`/${locale}/pos/${slug}`} target="_blank" rel="noopener">
              <MonitorSmartphone className="size-4" aria-hidden />
              {m.pos.openInNewTab}
            </a>
          </Button>
        }
      />
      <Card>
        {orders.length === 0 ? (
          <EmptyState icon={<ReceiptText className="size-6" />} title={o.empty} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <th>{o.number}</th>
                  <th>{o.time}</th>
                  <th>{o.items}</th>
                  <th>{o.source}</th>
                  <th>{o.status}</th>
                  <th>{o.payment}</th>
                  <th className="text-end!">{m.pos.total}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="font-display text-lg font-semibold tabular">#{r.number}</span>
                      {r.table_label ? <span className="block text-xs text-muted">{m.pos.table} {r.table_label}</span> : null}
                    </td>
                    <td className="whitespace-nowrap text-ink-soft">
                      {formatDate(r.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {r.staffName ? <span className="block text-xs text-muted">{fmt("{by}: {name}", { by: o.by, name: r.staffName })}</span> : null}
                    </td>
                    <td className="max-w-72">
                      <span className="line-clamp-2 text-ink-soft">
                        {r.items.map((i) => `${i.quantity}× ${pick(locale, i.name_ar, i.name_en)}`).join("، ")}
                      </span>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 text-ink-soft">
                        {r.source === "qr" ? <QrCode className="size-3.5" aria-hidden /> : <MonitorSmartphone className="size-3.5" aria-hidden />}
                        {r.source === "qr" ? m.pos.sourceQr : m.pos.sourcePos}
                      </span>
                    </td>
                    <td>
                      <Badge tone={statusTone[r.status]}>{o.statusLabels[r.status]}</Badge>
                    </td>
                    <td>
                      {r.payment_status === "paid" ? (
                        <span className="text-sm">
                          <Badge tone="success">{m.pos.paid}</Badge>
                          {r.payment_method ? <span className="ms-1.5 text-xs text-muted">{m.pos.method[r.payment_method]}</span> : null}
                        </span>
                      ) : r.payment_status === "refunded" ? (
                        <Badge tone="danger">{m.pos.refunded}</Badge>
                      ) : (
                        <Badge tone="warning">{m.pos.unpaid}</Badge>
                      )}
                    </td>
                    <td className="text-end font-semibold whitespace-nowrap tabular">
                      {money(r.total)}
                      {r.discount ? <span className="block text-xs font-normal text-muted">− {money(r.discount)}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {pages > 1 ? (
              <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
                <span className="text-muted">{fmt(o.pageOf, { page: page + 1, pages })}</span>
                <div className="flex gap-2">
                  {page > 0 ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link href={href(page - 1)}>
                        <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                        {o.previous}
                      </Link>
                    </Button>
                  ) : null}
                  {page + 1 < pages ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link href={href(page + 1)}>
                        {o.next}
                        <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </Card>
    </div>
  );
}
