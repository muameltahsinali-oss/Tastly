"use client";

/* eslint-disable @next/next/no-img-element -- Supabase public URLs; sizes are pre-optimized WebP. */

import { createContext, use, useState, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import { Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMenu } from "./engine";
import { buildOrderMessage, unitPrice, whatsappLink } from "./order";
import type { PublicProduct } from "./types";
import { contrastInk } from "@/lib/color";

/** Sheets portal into the template root so they inherit its CSS variables. */
const PortalCtx = createContext<HTMLElement | null>(null);
function usePortalContainer() {
  return use(PortalCtx) ?? undefined;
}

/*
 * Shared interactive surfaces. They are themed exclusively through the template's CSS
 * variables (--m-*), so each template looks different while behavior stays identical.
 */

export function MenuImage({
  src,
  alt,
  className,
  priority,
}: {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      className={cn("object-cover", className)}
    />
  );
}

export function SearchField({ className, inputClassName }: { className?: string; inputClassName?: string }) {
  const { query, setQuery, t } = useMenu();
  return (
    <label className={cn("relative flex items-center", className)}>
      <span className="sr-only">{t.search}</span>
      <Search className="pointer-events-none absolute start-3.5 size-4 opacity-60" aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.search}
        enterKeyHint="search"
        className={cn(
          "h-11 w-full bg-transparent ps-10 pe-3 text-[15px] outline-none placeholder:opacity-60 [&::-webkit-search-cancel-button]:hidden",
          inputClassName,
        )}
      />
      {query ? (
        <button
          type="button"
          onClick={() => setQuery("")}
          className="absolute end-2 inline-flex size-7 items-center justify-center rounded-full opacity-70 hover:opacity-100"
          aria-label={t.close}
        >
          <X className="size-4" />
        </button>
      ) : null}
    </label>
  );
}

export function NoResults() {
  const { t, query, hasResults } = useMenu();
  if (hasResults || !query) return null;
  return (
    <p className="px-4 py-16 text-center text-[15px] opacity-70" role="status">
      {t.searchNoResults.replace("{query}", query)}
    </p>
  );
}

export function EmptyMenu() {
  const { t, menu } = useMenu();
  if (menu.categories.length) return null;
  return <p className="px-4 py-20 text-center opacity-70">{t.empty}</p>;
}

/** Lowest price for products with variants ("from 6,500"). */
export function priceLabel(p: PublicProduct, price: (v: number) => string, fromLabel: string) {
  if (p.variants.length) {
    const min = Math.min(...p.variants.map((v) => v.price));
    return `${fromLabel} ${price(min)}`;
  }
  return price(p.price);
}

export function ProductSheet() {
  const { selected, closeProduct, text, price, t, cart, showImages, locale } = useMenu();
  const [variantId, setVariantId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const [shownFor, setShownFor] = useState(selected);
  if (shownFor !== selected) {
    setShownFor(selected);
    setVariantId(selected?.variants[0]?.id ?? null);
    setAddonIds([]);
    setQty(1);
  }
  const portal = usePortalContainer();

  const p = selected;
  const name = p ? text(p.name_ar, p.name_en) : "";
  const description = p ? text(p.description_ar, p.description_en) : "";
  const total = p ? unitPrice({ product: p, variantId, addonIds }) * qty : 0;

  return (
    <D.Root open={Boolean(p)} onOpenChange={(o) => !o && closeProduct()}>
      <D.Portal container={portal}>
        <D.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-fade-in" />
        <D.Content
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="m-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[var(--m-radius-lg)] bg-[var(--m-surface)] text-[var(--m-ink)] shadow-2xl data-[state=open]:animate-slide-up sm:inset-auto sm:start-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-y-1/2 sm:rounded-[var(--m-radius-lg)] ltr:sm:-translate-x-1/2 rtl:sm:translate-x-1/2"
          style={{ fontFamily: "var(--m-font-body)" }}
        >
          {p ? (
            <>
              <div className="relative">
                {showImages && p.image_url ? (
                  <MenuImage src={p.image_url} alt={name} className="aspect-[4/3] w-full" priority />
                ) : null}
                <D.Close
                  className="absolute end-3 top-3 inline-flex size-9 items-center justify-center rounded-full bg-[var(--m-surface)]/90 text-[var(--m-ink)] shadow"
                  aria-label={t.close}
                >
                  <X className="size-4" />
                </D.Close>
              </div>
              <div className="flex-1 overflow-y-auto px-5 pt-5 pb-4">
                <div className={cn("flex items-start justify-between gap-4", !(showImages && p.image_url) && "pe-10")}>
                  <D.Title className="text-xl leading-snug font-semibold" style={{ fontFamily: "var(--m-font-display)" }}>
                    {name}
                  </D.Title>
                  <p className="shrink-0 pt-0.5 text-lg font-semibold tabular text-[var(--m-price)]">
                    {price(unitPrice({ product: p, variantId, addonIds }), p.currency)}
                  </p>
                </div>
                {!p.is_available ? (
                  <p className="mt-2 inline-flex rounded-full bg-[var(--m-muted-bg)] px-2.5 py-0.5 text-xs font-medium">
                    {t.soldOut}
                  </p>
                ) : null}
                <D.Description className={cn("mt-3 text-[15px] leading-relaxed text-[var(--m-muted)]", !description && "sr-only")}>
                  {description || name}
                </D.Description>
                {p.tags.length ? (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {p.tags.map((tag) => (
                      <li key={tag} className="rounded-full border border-[var(--m-line)] px-2.5 py-0.5 text-xs">
                        {tag}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {p.variants.length ? (
                  <fieldset className="mt-6">
                    <legend className="mb-2 text-sm font-semibold">{t.sizes}</legend>
                    <div className="grid gap-2">
                      {p.variants.map((v) => (
                        <label
                          key={v.id}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--m-radius)] border border-[var(--m-line)] px-3.5 py-3 has-[:checked]:border-[var(--m-accent)] has-[:checked]:ring-1 has-[:checked]:ring-[var(--m-accent)]"
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="variant"
                              checked={variantId === v.id}
                              onChange={() => setVariantId(v.id)}
                              className="accent-[var(--m-accent)]"
                            />
                            {text(v.name_ar, v.name_en)}
                          </span>
                          <span className="tabular text-sm">{price(v.price, p.currency)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : null}

                {p.addons.length ? (
                  <fieldset className="mt-6">
                    <legend className="mb-2 text-sm font-semibold">{t.extras}</legend>
                    <div className="grid gap-2">
                      {p.addons.map((a) => (
                        <label
                          key={a.id}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--m-radius)] border border-[var(--m-line)] px-3.5 py-3 has-[:checked]:border-[var(--m-accent)]"
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={addonIds.includes(a.id)}
                              onChange={(e) =>
                                setAddonIds((ids) => (e.target.checked ? [...ids, a.id] : ids.filter((i) => i !== a.id)))
                              }
                              className="accent-[var(--m-accent)]"
                            />
                            {text(a.name_ar, a.name_en)}
                          </span>
                          <span className="tabular text-sm">+{price(a.price, p.currency)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : null}
              </div>
              {cart.enabled && p.is_available ? (
                <div className="flex items-center gap-3 border-t border-[var(--m-line)] px-5 py-3">
                  <Stepper value={qty} onChange={setQty} label={t.quantity} />
                  <button
                    type="button"
                    onClick={() => {
                      cart.add(p, variantId, addonIds, qty);
                      closeProduct();
                    }}
                    className="flex h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-[var(--m-radius)] bg-[var(--m-accent)] px-4 text-[15px] font-semibold whitespace-nowrap text-[var(--m-accent-ink)]"
                  >
                    <span className="truncate">{t.addToOrder}</span>
                    <span className="tabular">{price(total, p.currency)}</span>
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center rounded-[var(--m-radius)] border border-[var(--m-line)]" role="group" aria-label={label}>
      <button
        type="button"
        className="inline-flex size-11 items-center justify-center disabled:opacity-40"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        aria-label="−"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-6 text-center font-semibold tabular" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="inline-flex size-11 items-center justify-center disabled:opacity-40"
        onClick={() => onChange(Math.min(99, value + 1))}
        disabled={value >= 99}
        aria-label="+"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function CartBar() {
  const { cart, order, t, price } = useMenu();
  if (!cart.enabled) return null;
  // After sending to the cashier: a status pill that reopens the order sheet.
  if (cart.count === 0 && order.active) {
    const s = order.active.status;
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => cart.setOpen(true)}
          className="pointer-events-auto mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-3 rounded-[var(--m-radius-lg)] bg-[var(--m-ink)] px-5 font-semibold text-[var(--m-bg)] shadow-xl"
        >
          <span className="flex items-center gap-2.5">
            <span className={cn("size-2.5 rounded-full", s === "ready" ? "bg-[#7fc77a]" : s === "cancelled" ? "bg-[#e5675b]" : "animate-pulse bg-[#e8a33d]")} aria-hidden />
            {t.guest.orderNumber.replace("{n}", String(order.active.number))}
          </span>
          <span className="text-sm opacity-90">{t.guest.status[s]}</span>
        </button>
      </div>
    );
  }
  if (cart.count === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={() => cart.setOpen(true)}
        className="pointer-events-auto mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-3 rounded-[var(--m-radius-lg)] bg-[var(--m-accent)] px-5 font-semibold text-[var(--m-accent-ink)] shadow-xl"
      >
        <span className="flex items-center gap-2">
          <ShoppingBag className="size-5" aria-hidden />
          {t.viewOrder}
          <span className="rounded-full bg-black/15 px-2 text-sm tabular">{cart.count}</span>
        </span>
        <span className="tabular">{price(cart.total)}</span>
      </button>
    </div>
  );
}

const STATUS_STEPS = ["new", "preparing", "ready"] as const;

function OrderStatusView() {
  const { order, t, price } = useMenu();
  const o = order.active;
  if (!o) return null;
  const stepIndex = o.status === "completed" ? 3 : STATUS_STEPS.indexOf(o.status as (typeof STATUS_STEPS)[number]);
  return (
    <div className="px-5 py-6 text-center">
      <p className="text-sm text-[var(--m-muted)]">{t.guest.placedBody}</p>
      <p className="mt-1 text-6xl leading-none font-bold tabular" style={{ fontFamily: "var(--m-font-display)" }}>
        {o.number}
      </p>
      {o.status === "cancelled" ? (
        <p className="mx-auto mt-6 inline-flex rounded-full bg-[#e5675b]/12 px-4 py-1.5 text-sm font-semibold text-[#c2410c]">{t.guest.status.cancelled}</p>
      ) : (
        <ol className="mx-auto mt-7 grid max-w-sm grid-cols-3 gap-2" aria-label={t.guest.statusTitle}>
          {STATUS_STEPS.map((step, i) => {
            const done = i <= stepIndex;
            const current = i === stepIndex;
            return (
              <li key={step} className="flex flex-col items-center gap-2" aria-current={current ? "step" : undefined}>
                <span
                  className={cn(
                    "h-1.5 w-full rounded-full transition-colors",
                    done ? "bg-[var(--m-accent)]" : "bg-[var(--m-line)]",
                    current && step !== "ready" && "animate-pulse",
                  )}
                />
                <span className={cn("text-xs", done ? "font-semibold" : "text-[var(--m-muted)]")}>{t.guest.status[step]}</span>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mx-auto mt-7 flex max-w-sm items-center justify-between rounded-[var(--m-radius)] border border-[var(--m-line)] px-4 py-3 text-sm">
        <span className="text-[var(--m-muted)]">{t.orderTotal}</span>
        <span className="font-semibold tabular">{price(o.total, o.currency)}</span>
      </div>
      {o.status !== "cancelled" ? <p className="mt-3 text-sm text-[var(--m-muted)]">{t.guest.payAtCounter}</p> : null}
    </div>
  );
}

export function CartSheet() {
  const { cart, order, t, text, price, menu, locale } = useMenu();
  const portal = usePortalContainer();
  const sendWhatsapp = () => {
    if (!menu.restaurant.whatsapp) return;
    const message = buildOrderMessage({
      lines: cart.lines,
      locale,
      currency: menu.restaurant.currency,
      header: t.orderMessageHeader.replace("{name}", text(menu.restaurant.name_ar, menu.restaurant.name_en)),
      totalLabel: t.orderMessageTotal,
      noteLabel: t.orderMessageNote,
      note: [cart.table.trim() ? `${t.guest.tableNumber}: ${cart.table.trim()}` : "", cart.note].filter(Boolean).join(" — "),
    });
    cart.markSent();
    window.open(whatsappLink(menu.restaurant.whatsapp, message), "_blank", "noopener,noreferrer");
  };
  if (!cart.enabled) return null;
  const showStatus = cart.lines.length === 0 && order.active;
  return (
    <D.Root open={cart.open} onOpenChange={cart.setOpen}>
      <D.Portal container={portal}>
        <D.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <D.Content
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[var(--m-radius-lg)] bg-[var(--m-surface)] text-[var(--m-ink)] shadow-2xl sm:inset-auto sm:start-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-y-1/2 sm:rounded-[var(--m-radius-lg)] ltr:sm:-translate-x-1/2 rtl:sm:translate-x-1/2"
          style={{ fontFamily: "var(--m-font-body)" }}
        >
          <div className="flex items-center justify-between border-b border-[var(--m-line)] px-5 py-4">
            <D.Title className="text-lg font-semibold" style={{ fontFamily: "var(--m-font-display)" }}>
              {showStatus ? t.guest.statusTitle : t.order}
            </D.Title>
            <D.Close className="inline-flex size-9 items-center justify-center rounded-full" aria-label={t.close}>
              <X className="size-4" />
            </D.Close>
          </div>
          <D.Description className="sr-only">{cart.channels.cashier ? t.guest.payAtCounter : t.orderDisclaimer}</D.Description>
          <div className="flex-1 overflow-y-auto">
            {showStatus ? (
              <OrderStatusView />
            ) : cart.lines.length === 0 ? (
              <p className="px-5 py-10 text-center opacity-70">{t.orderEmpty}</p>
            ) : (
              <div className="px-5 py-3">
                <ul className="divide-y divide-[var(--m-line)]">
                  {cart.lines.map((l) => {
                    const variant = l.variantId ? l.product.variants.find((v) => v.id === l.variantId) : null;
                    const addons = l.product.addons.filter((a) => l.addonIds.includes(a.id));
                    return (
                      <li key={l.key} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{text(l.product.name_ar, l.product.name_en)}</p>
                          {variant || addons.length ? (
                            <p className="text-sm text-[var(--m-muted)]">
                              {[variant ? text(variant.name_ar, variant.name_en) : null, ...addons.map((a) => `+ ${text(a.name_ar, a.name_en)}`)]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                          <p className="mt-0.5 text-sm tabular">{price(unitPrice(l) * l.qty)}</p>
                        </div>
                        <Stepper value={l.qty} onChange={(v) => cart.setQty(l.key, v)} label={t.quantity} />
                        <button
                          type="button"
                          className="inline-flex size-9 items-center justify-center rounded-full opacity-60 hover:opacity-100"
                          onClick={() => cart.setQty(l.key, 0)}
                          aria-label={`${t.close}: ${text(l.product.name_ar, l.product.name_en)}`}
                        >
                          <X className="size-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className={cn("mt-4 grid gap-3", cart.channels.cashier && "sm:grid-cols-[8rem_1fr]")}>
                  {cart.channels.cashier ? (
                    <label className="block">
                      <span className="text-sm font-medium">{t.guest.tableNumber}</span>
                      <input
                        value={cart.table}
                        onChange={(e) => cart.setTable(e.target.value)}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={20}
                        className="mt-1.5 h-11 w-full rounded-[var(--m-radius)] border border-[var(--m-line)] bg-transparent px-3 text-[15px] outline-none focus:border-[var(--m-accent)]"
                      />
                    </label>
                  ) : null}
                  <label className="block">
                    <span className="text-sm font-medium">{t.orderNote}</span>
                    <textarea
                      value={cart.note}
                      onChange={(e) => cart.setNote(e.target.value.slice(0, 500))}
                      rows={cart.channels.cashier ? 1 : 2}
                      className="mt-1.5 min-h-11 w-full rounded-[var(--m-radius)] border border-[var(--m-line)] bg-transparent px-3 py-2 text-[15px] outline-none focus:border-[var(--m-accent)]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
          {showStatus ? (
            <div className="border-t border-[var(--m-line)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  order.dismiss();
                  cart.setOpen(false);
                }}
                className="flex h-12 w-full items-center justify-center rounded-[var(--m-radius)] border border-[var(--m-line)] font-semibold"
              >
                {t.guest.newOrder}
              </button>
            </div>
          ) : cart.lines.length ? (
            <div className="border-t border-[var(--m-line)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mb-3 flex items-center justify-between font-semibold">
                <span>{t.orderTotal}</span>
                <span className="tabular">{price(cart.total)}</span>
              </div>
              {order.error ? (
                <p role="alert" className="mb-3 rounded-[var(--m-radius)] bg-[#e5675b]/12 px-3 py-2 text-sm text-[#b42318]">
                  {t.guest[order.error]}
                </p>
              ) : null}
              {cart.channels.cashier ? (
                <button
                  type="button"
                  onClick={() => void order.submit()}
                  disabled={order.submitting}
                  aria-busy={order.submitting || undefined}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--m-radius)] bg-[var(--m-accent)] font-semibold text-[var(--m-accent-ink)] disabled:opacity-60"
                >
                  <ShoppingBag className="size-5" aria-hidden />
                  {order.submitting ? t.guest.sending : t.guest.sendToCashier}
                </button>
              ) : null}
              {cart.channels.whatsapp ? (
                cart.channels.cashier ? (
                  <button type="button" onClick={sendWhatsapp} className="mt-2 flex h-10 w-full items-center justify-center gap-2 text-sm font-medium text-[var(--m-muted)] hover:text-[var(--m-ink)]">
                    <WhatsappIcon />
                    {t.guest.orWhatsapp}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={sendWhatsapp}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-[var(--m-radius)] bg-[#1f9d55] font-semibold text-white"
                  >
                    <WhatsappIcon />
                    {t.orderSend}
                  </button>
                )
              ) : null}
              <p className="mt-2 text-center text-xs text-[var(--m-muted)]">{cart.channels.cashier ? t.guest.payAtCounter : t.orderDisclaimer}</p>
            </div>
          ) : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function WhatsappIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.2-.1-1-.4-2-1.2-.7-.7-1.2-1.5-1.4-1.7-.1-.2 0-.4.1-.5l.4-.4.2-.4v-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.2-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 2.2.9 2.6.7 3.1.7.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.3-.6-.4Z" />
    </svg>
  );
}

/** Wrapper that applies a template's CSS variables and direction. */
export function TemplateRoot({
  vars,
  className,
  children,
}: {
  vars: Record<string, string>;
  className?: string;
  children: ReactNode;
}) {
  const { locale, accent } = useMenu();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const style = {
    ...vars,
    ...(accent ? { "--m-accent": accent, "--m-price": accent, "--m-accent-ink": contrastInk(accent) } : {}),
  } as React.CSSProperties;
  return (
    <div
      ref={setContainer}
      dir={locale === "ar" ? "rtl" : "ltr"}
      lang={locale}
      style={{ ...style, fontFamily: "var(--m-font-body)" }}
      className={cn("min-h-dvh bg-[var(--m-bg)] text-[var(--m-ink)] antialiased", className)}
    >
      <PortalCtx value={container}>
        {children}
        <ProductSheet />
        <CartSheet />
        <CartBar />
      </PortalCtx>
    </div>
  );
}
