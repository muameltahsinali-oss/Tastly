"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  Banknote,
  Bell,
  BellOff,
  ChefHat,
  CircleCheck,
  Clock,
  CreditCard,
  History,
  LayoutGrid,
  LogOut,
  Minus,
  MoreHorizontal,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Input, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/primitives";
import { LocaleSwitch } from "@/components/locale-switch";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { formatPrice, parsePrice } from "@/lib/money";
import { cn, pick } from "@/lib/utils";
import type { OrderItemRow, OrderRow, OrderStatus, PaymentMethod } from "@/lib/supabase/database.types";
import { cartTotal, lineKey, unitPrice, type CartLine } from "@/features/public-menu/order";
import type { PublicCategory, PublicProduct } from "@/features/public-menu/types";
import { posCancelAction, posLogoutAction, posPayAction, posPlaceOrderAction, posSetStatusAction } from "@/server/actions/pos";

type Order = OrderRow & { items: OrderItemRow[] };
type ItemOption = { kind: "variant" | "addon"; name_ar: string | null; name_en: string | null };

const POLL_MS = 4000;
const OPEN: OrderStatus[] = ["new", "preparing", "ready"];
const SOUND_KEY = "tastly:pos:sound";

export type PosAppProps = {
  restaurant: { id: string; slug: string; name: string; currency: string };
  actor: { kind: "owner" | "staff"; name: string };
  categories: PublicCategory[];
  initialOrders: Order[];
};

export function PosApp({ restaurant, actor, categories, initialOrders }: PosAppProps) {
  const { locale, messages: m } = useI18n();
  const p = m.pos;
  const router = useRouter();
  const [view, setView] = useState<"board" | "new">("board");
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [offline, setOffline] = useState(false);
  const [sound, setSound] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [closedOpen, setClosedOpen] = useState(false);
  const [payFor, setPayFor] = useState<Order | null>(null);
  const [cancelFor, setCancelFor] = useState<Order | null>(null);
  const seen = useRef(new Set(initialOrders.map((o) => o.id)));
  const audio = useRef<AudioContext | null>(null);
  const money = useCallback((v: number) => formatPrice(v, restaurant.currency, locale), [restaurant.currency, locale]);

  useEffect(() => {
    try {
      // Browser-only preference, read after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(SOUND_KEY) === "0") setSound(false);
    } catch {
      /* storage unavailable */
    }
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const chime = useCallback(() => {
    if (!sound) return;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audio.current ?? new AC();
      audio.current = ctx;
      void ctx.resume();
      [880, 1318.5].forEach((freq, i) => {
        const at = ctx.currentTime + i * 0.18;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
        o.connect(g).connect(ctx.destination);
        o.start(at);
        o.stop(at + 0.45);
      });
    } catch {
      /* audio not available */
    }
  }, [sound]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/pos/orders?restaurant=${restaurant.id}`, { cache: "no-store" });
      if (res.status === 401) {
        router.refresh();
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { orders: Order[] };
      const fresh = data.orders.filter((o) => !seen.current.has(o.id));
      for (const o of data.orders) seen.current.add(o.id);
      const incoming = fresh.filter((o) => o.source === "qr" && o.status === "new");
      if (incoming.length) {
        chime();
        for (const o of incoming) toast(fmt(p.newOrderAlert, { n: o.number }), { icon: <QrCode className="size-4" /> });
      }
      setOrders(data.orders);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [restaurant.id, router, chime, p.newOrderAlert]);

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (next) {
      // Unlock audio on this user gesture.
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audio.current = audio.current ?? new AC();
        void audio.current.resume();
      } catch {
        /* ignore */
      }
    }
  };

  const startOfToday = useMemo(() => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [now]);
  const open = orders.filter((o) => OPEN.includes(o.status));
  const closed = orders.filter((o) => !OPEN.includes(o.status));
  const salesToday = orders
    .filter((o) => o.payment_status === "paid" && o.paid_at && Date.parse(o.paid_at) >= startOfToday)
    .reduce((s, o) => s + o.total, 0);
  const ordersToday = orders.filter((o) => o.status !== "cancelled" && Date.parse(o.created_at) >= startOfToday).length;

  const runAction = async (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string) => {
    const r = await fn();
    if (!r.ok) {
      toast.error(errorText(m, r.error));
      return false;
    }
    if (success) toast.success(success);
    await refresh();
    return true;
  };

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="bg-ember flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[#fbf3e6] sm:px-5">
        <div className="min-w-0 flex-1 sm:flex-none">
          <p className="eyebrow text-saffron">{p.title}</p>
          <p className="truncate font-display text-xl leading-tight font-semibold">{restaurant.name}</p>
        </div>

        <nav className="order-last flex w-full rounded-2xl bg-white/[0.07] p-1 sm:order-none sm:w-auto" aria-label={p.title}>
          {(
            [
              ["board", p.board, LayoutGrid, open.length],
              ["new", p.newOrder, Plus, 0],
            ] as const
          ).map(([key, label, Icon, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-pressed={view === key}
              className={cn(
                "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors sm:flex-none",
                view === key ? "bg-saffron text-char" : "text-[#e9d9c0] hover:bg-white/[0.06]",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
              {count ? (
                <span className={cn("rounded-full px-1.5 text-xs tabular", view === key ? "bg-char/15" : "bg-white/15")}>{count}</span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="ms-auto hidden items-center gap-5 md:flex">
          <HeaderStat label={p.salesToday} value={money(salesToday)} />
          <HeaderStat label={p.ordersToday} value={String(ordersToday)} />
        </div>

        <div className="flex items-center gap-1">
          {offline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-danger/25 px-3 py-1 text-xs font-semibold text-[#ffd9d3]" role="status">
              <WifiOff className="size-3.5" aria-hidden />
              <span className="hidden lg:inline">{p.offline}</span>
            </span>
          ) : null}
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? p.soundOn : p.soundOff}
            title={sound ? p.soundOn : p.soundOff}
            className="inline-flex size-10 items-center justify-center rounded-xl text-[#e9d9c0] hover:bg-white/[0.08]"
          >
            {sound ? <Bell className="size-5" aria-hidden /> : <BellOff className="size-5" aria-hidden />}
          </button>
          <Menu>
            <MenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-10 items-center gap-2 rounded-xl ps-1.5 pe-3 text-sm font-semibold text-[#fbf3e6] hover:bg-white/[0.08]"
              >
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-saffron text-xs text-char" aria-hidden>
                  {actor.name.trim()[0]?.toUpperCase() ?? "T"}
                </span>
                <span className="hidden max-w-32 truncate sm:inline">{actor.kind === "owner" ? p.ownerMode : actor.name}</span>
              </button>
            </MenuTrigger>
            <MenuContent>
              <div className="px-2.5 py-1.5 text-xs text-muted">{fmt(p.operator, { name: actor.name })}</div>
              {actor.kind === "owner" ? (
                <MenuItem onSelect={() => router.push(`/${locale}/dashboard`)}>
                  <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
                  {p.backToDashboard}
                </MenuItem>
              ) : (
                <MenuItem
                  onSelect={async () => {
                    await posLogoutAction();
                    router.refresh();
                  }}
                >
                  <LogOut className="size-4" aria-hidden />
                  {p.signOut}
                </MenuItem>
              )}
            </MenuContent>
          </Menu>
          <LocaleSwitch className="hidden rounded-xl text-[#d9c7ab] hover:bg-white/[0.06] hover:text-[#fffaf1] lg:inline-flex" />
        </div>
      </header>

      <main className="min-h-0 flex-1">
        {view === "board" ? (
          <Board
            open={open}
            closedCount={closed.length}
            now={now}
            money={money}
            onShowClosed={() => setClosedOpen(true)}
            onStatus={(o, status) => runAction(() => posSetStatusAction({ restaurantId: restaurant.id, orderId: o.id, status }))}
            onPay={setPayFor}
            onCancel={setCancelFor}
            onNew={() => setView("new")}
          />
        ) : (
          <NewOrder
            categories={categories}
            money={money}
            currency={restaurant.currency}
            onPlace={async (lines, table, note, pay) => {
              const r = await posPlaceOrderAction({
                restaurantId: restaurant.id,
                items: lines.map((l) => ({ product_id: l.product.id, variant_id: l.variantId, addon_ids: l.addonIds, quantity: l.qty })),
                table,
                note,
                payNow: pay,
              });
              if (!r.ok) {
                toast.error(errorText(m, r.error));
                return false;
              }
              seen.current.add(r.data.id);
              toast.success(fmt(p.placed, { n: r.data.number }));
              await refresh();
              setView("board");
              return true;
            }}
          />
        )}
      </main>

      <Dialog open={closedOpen} onOpenChange={setClosedOpen} title={p.recent} size="lg" closeLabel={m.common.close}>
        {closed.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">{p.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {closed.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="font-display text-xl font-semibold tabular">#{o.number}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate">{o.items.map((i) => `${i.quantity}× ${pick(locale, i.name_ar, i.name_en)}`).join("، ")}</p>
                  <p className="text-xs text-muted">
                    {new Date(o.created_at).toLocaleTimeString(locale === "ar" ? "ar-IQ" : "en-GB", { hour: "2-digit", minute: "2-digit" })}
                    {o.table_label ? ` · ${p.table} ${o.table_label}` : ""}
                  </p>
                </div>
                <StatusBadge order={o} />
                <span className="font-semibold tabular">{money(o.total)}</span>
                {o.status === "completed" && o.payment_status === "unpaid" ? (
                  <Button size="sm" onClick={() => setPayFor(o)}>
                    {p.pay}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Dialog>

      <PaymentDialog
        key={payFor?.id ?? "none"}
        open={Boolean(payFor)}
        onOpenChange={(v) => !v && setPayFor(null)}
        title={payFor ? `${p.pay} · #${payFor.number}` : p.pay}
        subtotal={payFor?.subtotal ?? 0}
        money={money}
        currency={restaurant.currency}
        onConfirm={async (method, discount) => {
          if (!payFor) return;
          const ok = await runAction(
            () => posPayAction({ restaurantId: restaurant.id, orderId: payFor.id, method, discount }),
            p.paymentDone,
          );
          if (ok) setPayFor(null);
        }}
      />

      <CancelDialog
        order={cancelFor}
        onOpenChange={(v) => !v && setCancelFor(null)}
        onConfirm={async (reason) => {
          if (!cancelFor) return;
          const ok = await runAction(() => posCancelAction({ restaurantId: restaurant.id, orderId: cancelFor.id, reason }));
          if (ok) setCancelFor(null);
        }}
      />
    </div>
  );
}

function HeaderStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-end">
      <p className="text-[11px] font-medium text-[#a8937a]">{label}</p>
      <p className="text-base font-semibold tabular">{value}</p>
    </div>
  );
}

function StatusBadge({ order }: { order: Order }) {
  const { messages: m } = useI18n();
  if (order.status === "cancelled") return <Badge tone="danger">{m.ordersPage.statusLabels.cancelled}</Badge>;
  if (order.payment_status === "refunded") return <Badge tone="danger">{m.pos.refunded}</Badge>;
  if (order.payment_status === "paid") return <Badge tone="success">{m.pos.paid}</Badge>;
  return <Badge tone="warning">{m.pos.unpaid}</Badge>;
}

/* ------------------------------------------------------------------ Board */

const COLUMNS = [
  { status: "new", icon: Bell, tint: "bg-brand" },
  { status: "preparing", icon: ChefHat, tint: "bg-saffron" },
  { status: "ready", icon: CircleCheck, tint: "bg-success" },
] as const;

function Board({
  open,
  closedCount,
  now,
  money,
  onShowClosed,
  onStatus,
  onPay,
  onCancel,
  onNew,
}: {
  open: Order[];
  closedCount: number;
  now: number;
  money: (v: number) => string;
  onShowClosed: () => void;
  onStatus: (o: Order, s: "preparing" | "ready" | "completed") => Promise<boolean>;
  onPay: (o: Order) => void;
  onCancel: (o: Order) => void;
  onNew: () => void;
}) {
  const { messages: m } = useI18n();
  const p = m.pos;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
        <h1 className="font-display text-2xl font-semibold">{p.board}</h1>
        <Button variant="secondary" size="sm" onClick={onShowClosed}>
          <History className="size-4" aria-hidden />
          {p.recent}
          <span className="tabular text-muted">{closedCount}</span>
        </Button>
      </div>
      {open.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl bg-saffron-soft text-[#8a5a12] ring-1 ring-saffron/25 ring-inset">
            <ShoppingBag className="size-7" aria-hidden />
          </div>
          <p className="mt-5 font-display text-2xl">{p.empty}</p>
          <p className="mt-1.5 max-w-sm text-sm text-muted">{p.emptyHint}</p>
          <Button className="mt-6" size="lg" onClick={onNew}>
            <Plus className="size-4" aria-hidden />
            {p.newOrder}
          </Button>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4 sm:px-5 lg:grid-cols-3 lg:content-stretch lg:overflow-hidden">
          {COLUMNS.map((col) => {
            const list = open.filter((o) => o.status === col.status).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
            const Icon = col.icon;
            return (
              <section key={col.status} className="flex flex-col rounded-[20px] bg-sunken/70 ring-1 ring-line ring-inset lg:min-h-0" aria-label={p.columns[col.status]}>
                <header className="flex items-center gap-2 px-4 pt-3.5 pb-2">
                  <span className={cn("size-2.5 rounded-full", col.tint)} aria-hidden />
                  <h2 className="text-sm font-semibold">{p.columns[col.status]}</h2>
                  <span className="ms-auto rounded-full bg-surface px-2 text-xs font-semibold tabular ring-1 ring-line">{list.length}</span>
                  <Icon className="size-4 text-muted" aria-hidden />
                </header>
                <ol className="flex flex-col gap-3 px-3 pb-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                  {list.map((o) => (
                    <OrderCard key={o.id} order={o} now={now} money={money} onStatus={onStatus} onPay={onPay} onCancel={onCancel} />
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order: o,
  now,
  money,
  onStatus,
  onPay,
  onCancel,
}: {
  order: Order;
  now: number;
  money: (v: number) => string;
  onStatus: (o: Order, s: "preparing" | "ready" | "completed") => Promise<boolean>;
  onPay: (o: Order) => void;
  onCancel: (o: Order) => void;
}) {
  const { locale, messages: m } = useI18n();
  const p = m.pos;
  const [pending, start] = useTransition();
  const minutes = Math.max(0, Math.floor((now - Date.parse(o.created_at)) / 60_000));
  const unpaid = o.payment_status === "unpaid";
  const late = minutes >= 20 && o.status !== "ready";
  const next =
    o.status === "new"
      ? { status: "preparing" as const, label: p.start }
      : o.status === "preparing"
        ? { status: "ready" as const, label: p.markReady }
        : { status: "completed" as const, label: p.complete };
  const primaryIsPay = o.status === "ready" && unpaid;

  return (
    <li className={cn("rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line ring-inset", o.status === "new" && o.source === "qr" && "ring-2 ring-brand/40")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-3xl leading-none font-semibold tabular">#{o.number}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span className={cn("inline-flex items-center gap-1", late && "font-semibold text-danger")}>
              <Clock className="size-3.5" aria-hidden />
              {minutes < 1 ? p.justNow : fmt(p.minutesAgo, { n: minutes })}
            </span>
            {o.table_label ? (
              <span className="rounded-md bg-char px-1.5 py-0.5 font-semibold text-[#fbf3e6]">
                {p.table} {o.table_label}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Badge tone={o.source === "qr" ? "saffron" : "neutral"}>
            {o.source === "qr" ? <QrCode className="size-3" aria-hidden /> : null}
            {o.source === "qr" ? p.sourceQr : p.sourcePos}
          </Badge>
          <Menu>
            <MenuTrigger asChild>
              <button type="button" className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink" aria-label={m.common.more}>
                <MoreHorizontal className="size-4" />
              </button>
            </MenuTrigger>
            <MenuContent>
              {unpaid && !primaryIsPay ? (
                <MenuItem onSelect={() => onPay(o)}>
                  <Banknote className="size-4" aria-hidden />
                  {p.pay}
                </MenuItem>
              ) : null}
              <MenuItem destructive onSelect={() => onCancel(o)}>
                <Trash2 className="size-4" aria-hidden />
                {p.cancel}
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>

      <ul className="mt-3 space-y-1.5 border-t border-dashed border-line-strong pt-3 text-[15px]">
        {o.items.map((i) => {
          const opts = (Array.isArray(i.options) ? (i.options as unknown as ItemOption[]) : []).map((x) => pick(locale, x.name_ar, x.name_en));
          return (
            <li key={i.id} className="flex gap-2">
              <span className="min-w-6 font-semibold tabular text-brand">{i.quantity}×</span>
              <span className="min-w-0">
                <span className="font-medium">{pick(locale, i.name_ar, i.name_en)}</span>
                {opts.length ? <span className="block text-xs text-muted">{opts.join(" · ")}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
      {o.customer_note ? (
        <p className="mt-3 rounded-xl bg-saffron-soft px-3 py-2 text-sm text-[#6b4510]">
          <span className="font-semibold">{p.note}: </span>
          {o.customer_note}
        </p>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-lg font-semibold tabular">{money(o.total)}</span>
        <StatusBadge order={o} />
      </div>

      <div className="mt-3 flex gap-2">
        {primaryIsPay ? (
          <>
            <Button className="flex-1" onClick={() => onPay(o)}>
              <Banknote className="size-4" aria-hidden />
              {p.pay}
            </Button>
            <Button variant="secondary" loading={pending} onClick={() => start(async () => void (await onStatus(o, "completed")))}>
              {p.complete}
            </Button>
          </>
        ) : (
          <Button
            className="flex-1"
            variant={o.status === "new" ? "primary" : o.status === "preparing" ? "saffron" : "dark"}
            loading={pending}
            onClick={() => start(async () => void (await onStatus(o, next.status)))}
          >
            {next.label}
          </Button>
        )}
      </div>
    </li>
  );
}

/* -------------------------------------------------------------- New order */

function NewOrder({
  categories,
  money,
  currency,
  onPlace,
}: {
  categories: PublicCategory[];
  money: (v: number) => string;
  currency: string;
  onPlace: (lines: CartLine[], table: string | null, note: string | null, pay: { method: PaymentMethod; discount: number } | null) => Promise<boolean>;
}) {
  const { locale, messages: m } = useI18n();
  const p = m.pos;
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string | "all">("all");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [table, setTable] = useState("");
  const [note, setNote] = useState("");
  const [optionsFor, setOptionsFor] = useState<PublicProduct | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [pending, start] = useTransition();

  const q = query.trim().toLowerCase();
  const products = categories
    .filter((c) => cat === "all" || c.id === cat)
    .flatMap((c) => c.products)
    .filter((pr) => !q || `${pr.name_ar ?? ""} ${pr.name_en ?? ""}`.toLowerCase().includes(q));

  const add = (pr: PublicProduct, variantId: string | null, addonIds: string[], qty = 1) => {
    const key = lineKey(pr.id, variantId, addonIds);
    setLines((prev) => {
      const ex = prev.find((l) => l.key === key);
      if (ex) return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + qty) } : l));
      return [...prev, { key, product: pr, variantId, addonIds, qty }];
    });
  };
  const setQty = (key: string, qty: number) =>
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty: Math.min(99, qty) } : l))));
  const total = cartTotal(lines);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const place = (pay: { method: PaymentMethod; discount: number } | null) =>
    start(async () => {
      const ok = await onPlace(lines, table.trim() || null, note.trim() || null, pay);
      if (ok) {
        setLines([]);
        setTable("");
        setNote("");
        setPayOpen(false);
        setCartOpen(false);
      }
    });

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="font-display text-xl font-semibold">{p.cart}</h2>
        {lines.length ? (
          <button type="button" onClick={() => setLines([])} className="text-sm font-medium text-muted hover:text-danger">
            {p.clear}
          </button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {lines.length === 0 ? (
          <p className="py-14 text-center text-sm text-muted">{p.cartEmpty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((l) => {
              const v = l.variantId ? l.product.variants.find((x) => x.id === l.variantId) : null;
              const adds = l.product.addons.filter((a) => l.addonIds.includes(a.id));
              return (
                <li key={l.key} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{pick(locale, l.product.name_ar, l.product.name_en)}</p>
                    {v || adds.length ? (
                      <p className="truncate text-xs text-muted">
                        {[v ? pick(locale, v.name_ar, v.name_en) : null, ...adds.map((a) => `+ ${pick(locale, a.name_ar, a.name_en)}`)].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    <p className="text-sm tabular text-ink-soft">{money(unitPrice(l) * l.qty)}</p>
                  </div>
                  <div className="flex items-center rounded-xl bg-sunken" dir="ltr">
                    <button type="button" onClick={() => setQty(l.key, l.qty - 1)} className="inline-flex size-9 items-center justify-center rounded-xl hover:bg-line" aria-label="−">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-7 text-center font-semibold tabular">{l.qty}</span>
                    <button type="button" onClick={() => setQty(l.key, l.qty + 1)} className="inline-flex size-9 items-center justify-center rounded-xl hover:bg-line" aria-label="+">
                      <Plus className="size-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {lines.length ? (
          <div className="grid grid-cols-[6rem_1fr] gap-3 pt-2 pb-4">
            <label className="block text-sm">
              <span className="font-medium">{p.table}</span>
              <Input value={table} onChange={(e) => setTable(e.target.value.slice(0, 20))} placeholder={p.tablePlaceholder} className="mt-1.5" inputMode="numeric" />
            </label>
            <label className="block text-sm">
              <span className="font-medium">{p.note}</span>
              <Input value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} className="mt-1.5" />
            </label>
          </div>
        ) : null}
      </div>
      <div className="border-t border-line bg-surface px-5 py-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">{p.total}</span>
          <span className="text-2xl font-semibold tabular">{money(total)}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" disabled={!lines.length} loading={pending && !payOpen} onClick={() => place(null)}>
            {p.sendToBoard}
          </Button>
          <Button size="lg" disabled={!lines.length} onClick={() => setPayOpen(true)}>
            <Banknote className="size-4" aria-hidden />
            {p.payNow}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="grid h-full lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-h-0 flex-col">
        <div className="space-y-3 px-4 pt-4 sm:px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={p.searchMenu} className="h-12 rounded-2xl ps-10 text-base" type="search" />
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5">
            {[{ id: "all" as const, name_ar: p.all, name_en: p.all }, ...categories].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                aria-pressed={cat === c.id}
                className={cn(
                  "h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap ring-1 transition-colors ring-inset",
                  cat === c.id ? "bg-char text-[#fbf3e6] ring-char" : "bg-surface text-ink-soft ring-line-strong hover:text-ink",
                )}
              >
                {pick(locale, c.name_ar, c.name_en)}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-28 sm:px-5 lg:pb-6">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {products.map((pr) => {
              const hasOptions = pr.variants.length > 0 || pr.addons.length > 0;
              const inCart = lines.filter((l) => l.product.id === pr.id).reduce((s, l) => s + l.qty, 0);
              return (
                <li key={pr.id}>
                  <button
                    type="button"
                    disabled={!pr.is_available}
                    onClick={() => (hasOptions ? setOptionsFor(pr) : add(pr, null, []))}
                    className={cn(
                      "relative flex h-full min-h-28 w-full flex-col justify-between overflow-hidden rounded-2xl bg-surface p-3.5 text-start shadow-xs ring-1 ring-line transition-[transform,box-shadow] ring-inset hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45",
                      inCart && "ring-2 ring-brand",
                    )}
                  >
                    {pr.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- pre-optimized public thumbnails
                      <img src={pr.image_url} alt="" className="absolute inset-x-0 top-0 h-16 w-full object-cover opacity-90" loading="lazy" />
                    ) : null}
                    <span className={cn("relative font-semibold leading-snug", pr.image_url && "mt-16")}>{pick(locale, pr.name_ar, pr.name_en)}</span>
                    <span className="relative mt-2 flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold tabular text-brand">{money(pr.variants.length ? Math.min(...pr.variants.map((v) => v.price)) : pr.price)}</span>
                      {hasOptions ? <span className="text-xs text-muted">{p.choose}</span> : null}
                    </span>
                    {inCart ? (
                      <span className="absolute end-2 top-2 inline-flex min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white tabular">{inCart}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <aside className="hidden min-h-0 border-s border-line bg-surface lg:block">{cartPanel}</aside>

      <div className="fixed inset-x-0 bottom-0 z-30 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex h-14 w-full items-center justify-between rounded-2xl bg-char px-5 font-semibold text-[#fbf3e6] shadow-lg"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="size-5" aria-hidden />
            {p.cart}
            <span className="rounded-full bg-white/15 px-2 text-sm tabular">{count}</span>
          </span>
          <span className="tabular">{money(total)}</span>
        </button>
      </div>
      <Dialog open={cartOpen} onOpenChange={setCartOpen} title={p.cart} size="md" closeLabel={m.common.close}>
        <div className="-mx-5 -my-4 h-[70dvh]">{cartPanel}</div>
      </Dialog>

      <OptionsDialog product={optionsFor} money={money} onClose={() => setOptionsFor(null)} onAdd={(v, a, qty) => optionsFor && add(optionsFor, v, a, qty)} />

      <PaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        title={p.payNow}
        subtotal={total}
        money={money}
        currency={currency}
        loading={pending}
        onConfirm={async (method, discount) => place({ method, discount })}
      />
    </div>
  );
}

function OptionsDialog({
  product,
  money,
  onClose,
  onAdd,
}: {
  product: PublicProduct | null;
  money: (v: number) => string;
  onClose: () => void;
  onAdd: (variantId: string | null, addonIds: string[], qty: number) => void;
}) {
  const { locale, messages: m } = useI18n();
  const [variant, setVariant] = useState<string | null>(null);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [lastId, setLastId] = useState<string | null>(null);
  if (product && product.id !== lastId) {
    // Reset selection when a different dish is opened.
    setLastId(product.id);
    setVariant(product.variants[0]?.id ?? null);
    setAddons([]);
    setQty(1);
  }
  if (!product) return null;
  const line = { product, variantId: variant, addonIds: addons };
  return (
    <Dialog
      open={Boolean(product)}
      onOpenChange={(v) => !v && onClose()}
      title={pick(locale, product.name_ar, product.name_en)}
      closeLabel={m.common.close}
      footer={
        <>
          <div className="me-auto flex items-center rounded-xl bg-sunken" dir="ltr">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-line" aria-label="−">
              <Minus className="size-4" />
            </button>
            <span className="w-8 text-center font-semibold tabular">{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-line" aria-label="+">
              <Plus className="size-4" />
            </button>
          </div>
          <Button
            size="lg"
            onClick={() => {
              onAdd(variant, addons, qty);
              onClose();
            }}
          >
            {m.publicMenu.addToOrder} · {money(unitPrice(line) * qty)}
          </Button>
        </>
      }
    >
      {product.variants.length ? (
        <fieldset>
          <legend className="text-sm font-semibold">{m.publicMenu.sizes}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {product.variants.map((v) => (
              <label key={v.id} className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-3 ring-1 ring-inset", variant === v.id ? "bg-brand-soft ring-brand" : "ring-line-strong")}>
                <span className="flex items-center gap-2.5">
                  <input type="radio" name="variant" checked={variant === v.id} onChange={() => setVariant(v.id)} className="accent-[var(--color-brand)]" />
                  {pick(locale, v.name_ar, v.name_en)}
                </span>
                <span className="text-sm tabular">{money(v.price)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {product.addons.length ? (
        <fieldset className={cn(product.variants.length && "mt-5")}>
          <legend className="text-sm font-semibold">{m.publicMenu.extras}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {product.addons.map((a) => {
              const on = addons.includes(a.id);
              return (
                <label key={a.id} className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-3 ring-1 ring-inset", on ? "bg-brand-soft ring-brand" : "ring-line-strong")}>
                  <span className="flex items-center gap-2.5">
                    <input type="checkbox" checked={on} onChange={() => setAddons((x) => (on ? x.filter((i) => i !== a.id) : [...x, a.id]))} className="accent-[var(--color-brand)]" />
                    {pick(locale, a.name_ar, a.name_en)}
                  </span>
                  <span className="text-sm tabular">+{money(a.price)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </Dialog>
  );
}

/* --------------------------------------------------------------- Payment */

function PaymentDialog({
  open,
  onOpenChange,
  title,
  subtotal,
  money,
  currency,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  subtotal: number;
  money: (v: number) => string;
  currency: string;
  loading?: boolean;
  onConfirm: (method: PaymentMethod, discount: number) => Promise<void> | void;
}) {
  const { messages: m } = useI18n();
  const p = m.pos;
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [discountRaw, setDiscountRaw] = useState("");
  const [receivedRaw, setReceivedRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const discount = discountRaw.trim() ? parsePrice(discountRaw, currency) : 0;
  const discountValid = discount !== null && discount >= 0 && discount <= subtotal;
  const due = Math.max(0, subtotal - (discountValid ? (discount ?? 0) : 0));
  const received = receivedRaw.trim() ? parsePrice(receivedRaw, currency) : null;
  const change = received !== null && received >= due ? received - due : null;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={m.common.close}
      footer={
        <Button
          size="xl"
          className="w-full"
          loading={busy || loading}
          disabled={!discountValid}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm(method, discountValid ? (discount ?? 0) : 0);
            } finally {
              setBusy(false);
            }
          }}
        >
          <CircleCheck className="size-5" aria-hidden />
          {p.confirmPayment} · {money(due)}
        </Button>
      }
    >
      <div className="rounded-2xl bg-ember px-5 py-4 text-[#fbf3e6]">
        <p className="text-sm text-[#d9c7ab]">{p.toPay}</p>
        <p className="mt-1 text-4xl font-semibold tabular">{money(due)}</p>
        {discountValid && discount ? (
          <p className="mt-1 text-xs text-[#d9c7ab]">
            {p.subtotal} {money(subtotal)} − {p.discount} {money(discount)}
          </p>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label={m.ordersPage.payment}>
        {(
          [
            ["cash", Banknote],
            ["card", CreditCard],
            ["other", MoreHorizontal],
          ] as const
        ).map(([key, Icon]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={method === key}
            onClick={() => setMethod(key)}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-sm font-semibold ring-1 transition-colors ring-inset",
              method === key ? "bg-char text-[#fbf3e6] ring-char" : "bg-surface ring-line-strong hover:ring-ink/30",
            )}
          >
            <Icon className={cn("size-5", method === key && "text-saffron")} aria-hidden />
            {p.method[key]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium">{p.discount}</span>
          <Input
            value={discountRaw}
            onChange={(e) => setDiscountRaw(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            aria-invalid={!discountValid || undefined}
            className="mt-1.5 h-11 text-base tabular"
          />
          {!discountValid ? <span className="mt-1 block text-xs text-danger">{m.errors.invalidDiscount}</span> : null}
        </label>
        {method === "cash" ? (
          <label className="block text-sm">
            <span className="font-medium">{p.received}</span>
            <Input value={receivedRaw} onChange={(e) => setReceivedRaw(e.target.value)} inputMode="decimal" placeholder={String(due)} className="mt-1.5 h-11 text-base tabular" />
            {change !== null ? (
              <span className="mt-1 block text-sm font-semibold text-success">
                {p.change}: {money(change)}
              </span>
            ) : null}
          </label>
        ) : null}
      </div>
    </Dialog>
  );
}

function CancelDialog({
  order,
  onOpenChange,
  onConfirm,
}: {
  order: Order | null;
  onOpenChange: (v: boolean) => void;
  onConfirm: (reason: string | null) => Promise<void>;
}) {
  const { messages: m } = useI18n();
  const p = m.pos;
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      open={Boolean(order)}
      onOpenChange={(v) => {
        if (!v) setReason("");
        onOpenChange(v);
      }}
      title={order ? fmt(p.cancelTitle, { n: order.number }) : p.cancel}
      description={order?.payment_status === "paid" ? p.cancelPaid : undefined}
      confirmLabel={p.cancel}
      cancelLabel={m.common.back}
      loading={busy}
      onConfirm={async () => {
        setBusy(true);
        try {
          await onConfirm(reason.trim() || null);
          setReason("");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block text-sm">
        <span className="font-medium">{p.cancelReason}</span>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value.slice(0, 200))} className="mt-1.5 min-h-16" />
      </label>
    </ConfirmDialog>
  );
}

