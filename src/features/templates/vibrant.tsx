"use client";

import { Baloo_Bhaijaan_2, Readex_Pro } from "next/font/google";
import { Plus, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import { fontStack } from "@/lib/fonts";
import { useMenu } from "@/features/public-menu/engine";
import { EmptyMenu, MenuImage, NoResults, SearchField, TemplateRoot, priceLabel } from "@/features/public-menu/shared";
import type { PublicProduct } from "@/features/public-menu/types";
import { CategoryNav, HeaderActions, PoweredBy } from "./common";

const baloo = Baloo_Bhaijaan_2({ weight: ["600", "700", "800"], subsets: ["arabic", "latin"], variable: "--f-vibrant-display", display: "swap" });
const readex = Readex_Pro({ weight: ["400", "500", "600"], subsets: ["arabic", "latin"], variable: "--f-vibrant-body", display: "swap" });

/**
 * Template 02 — Modern Vibrant.
 * Cream base, chunky rounded type, color-coded categories, two-up photo cards
 * with a quick "+" action. Friendly, energetic, thumb-first.
 */
const vars = {
  "--m-bg": "#fdf6ec",
  "--m-surface": "#ffffff",
  "--m-ink": "#1e1b18",
  "--m-muted": "#6b6259",
  "--m-muted-bg": "#f8e8d2",
  "--m-line": "#eedcc3",
  "--m-accent": "#d4521f",
  "--m-accent-ink": "#ffffff",
  "--m-price": "#1e1b18",
  "--m-radius": "16px",
  "--m-radius-lg": "26px",
  "--m-font-display": `${fontStack(baloo)}, system-ui, sans-serif`,
  "--m-font-body": `${fontStack(readex)}, system-ui, sans-serif`,
};

// Warm, food-friendly tints (saffron, terracotta, sage, rose, sand, olive) instead of candy colours.
const PALETTE = ["#f3c15a", "#ec9a74", "#b5cf9e", "#f1b0a6", "#e9cf9f", "#cfcb8f"];
const colorFor = (i: number) => PALETTE[i % PALETTE.length];

export function VibrantTemplate() {
  const { menu, text, categories, featured, showFeatured, compact, t } = useMenu();
  const r = menu.restaurant;
  const description = text(r.description_ar, r.description_en);
  const order = new Map(menu.categories.map((c, i) => [c.id, i]));
  return (
    <TemplateRoot vars={vars} className={cn(baloo.variable, readex.variable)}>
      <div className="mx-auto max-w-5xl px-3 pt-3 sm:px-6 sm:pt-6">
        <header className="relative overflow-hidden rounded-[var(--m-radius-lg)] bg-[radial-gradient(120%_90%_at_100%_0%,#f08a3c_0%,var(--m-accent)_45%,#7a2a10_100%)] text-white shadow-[0_24px_48px_-28px_rgb(122_42_16/0.8)]">
          {r.cover_url ? (
            <>
              <MenuImage src={r.cover_url} alt="" className="absolute inset-0 h-full w-full" priority />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/10" aria-hidden />
            </>
          ) : (
            <svg className="absolute -end-16 -top-16 size-72 opacity-30" viewBox="0 0 200 200" aria-hidden>
              <circle cx="100" cy="100" r="96" fill="none" stroke="#ffd79a" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="70" fill="none" stroke="#ffd79a" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="44" fill="#f3c15a" />
            </svg>
          )}
          <div className="relative flex min-h-56 flex-col justify-between gap-6 p-5 sm:min-h-72 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              {r.logo_url ? (
                <MenuImage src={r.logo_url} alt="" className="size-16 rounded-2xl bg-white object-contain p-1 shadow-lg" priority />
              ) : (
                <span />
              )}
              <HeaderActions buttonClassName="rounded-full bg-white/90 text-[var(--m-ink)] hover:bg-white h-9 px-3 shadow-sm" />
            </div>
            <div>
              <h1 className="text-4xl leading-none font-extrabold sm:text-6xl" style={{ fontFamily: "var(--m-font-display)" }}>
                {text(r.name_ar, r.name_en)}
              </h1>
              {description ? <p className="mt-2 max-w-lg text-[15px] text-white/90">{description}</p> : null}
            </div>
          </div>
        </header>

        <div className="sticky top-0 z-30 -mx-3 bg-[var(--m-bg)]/95 px-3 pt-3 pb-2 backdrop-blur sm:-mx-6 sm:px-6">
          <SearchField className="rounded-full bg-white shadow-sm ring-1 ring-[var(--m-line)]" />
          <CategoryNav
            className="-mx-3 mt-2 sm:-mx-6"
            itemClassName="rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ring-[var(--m-line)] hover:ring-[var(--m-ink)]"
            activeClassName="!ring-[var(--m-ink)] text-[var(--m-ink)]"
            colorFor={(i) => colorFor(order.get(categories[i]?.id ?? "") ?? i)}
          />
        </div>

        <main className="pb-28">
          <EmptyMenu />
          <NoResults />
          {showFeatured && featured.length ? (
            <section aria-labelledby="featured-h" className="pt-6">
              <h2 id="featured-h" className="text-2xl font-extrabold" style={{ fontFamily: "var(--m-font-display)" }}>
                {t.featured}
              </h2>
              <div className="-mx-3 mt-3 flex snap-x scroll-px-3 gap-3 overflow-x-auto px-3 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6">
                {featured.map((p) => (
                  <BigCard key={p.id} p={p} />
                ))}
              </div>
            </section>
          ) : null}
          {categories.map((c) => {
            const color = colorFor(order.get(c.id) ?? 0);
            return (
              <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-36 pt-8">
                <div className="flex items-center gap-3">
                  <span className="size-4 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
                  <h2 id={`h-${c.id}`} className="text-2xl font-extrabold sm:text-3xl" style={{ fontFamily: "var(--m-font-display)" }}>
                    {text(c.name_ar, c.name_en)}
                  </h2>
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: color }}>
                    {c.products.length}
                  </span>
                </div>
                {text(c.description_ar, c.description_en) ? (
                  <p className="mt-1 text-sm text-[var(--m-muted)]">{text(c.description_ar, c.description_en)}</p>
                ) : null}
                {compact ? (
                  <ul className="mt-3 divide-y divide-[var(--m-line)] overflow-hidden rounded-[var(--m-radius)] bg-white ring-1 ring-[var(--m-line)]">
                    {c.products.map((p) => (
                      <CompactRow key={p.id} p={p} />
                    ))}
                  </ul>
                ) : (
                  <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {c.products.map((p) => (
                      <Card key={p.id} p={p} tint={color} />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </main>
        <PoweredBy />
      </div>
    </TemplateRoot>
  );
}

function QuickAdd({ p, className }: { p: PublicProduct; className?: string }) {
  const { cart, openProduct, t, text } = useMenu();
  if (!cart.enabled || !p.is_available) return null;
  const direct = p.variants.length === 0 && p.addons.length === 0;
  return (
    <button
      type="button"
      aria-label={`${t.addToOrder}: ${text(p.name_ar, p.name_en)}`}
      onClick={() => (direct ? cart.add(p, null, [], 1) : openProduct(p))}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--m-ink)] text-white transition-transform active:scale-90",
        className,
      )}
    >
      <Plus className="size-5" aria-hidden />
    </button>
  );
}

function Card({ p, tint }: { p: PublicProduct; tint: string }) {
  const { text, price, openProduct, showImages, t } = useMenu();
  const name = text(p.name_ar, p.name_en);
  return (
    <li className="relative">
      <button
        type="button"
        onClick={() => openProduct(p)}
        className={cn(
          "flex h-full w-full flex-col overflow-hidden rounded-[var(--m-radius)] bg-white text-start ring-1 ring-[var(--m-line)] transition-transform hover:-translate-y-0.5 hover:shadow-md",
          !p.is_available && "opacity-60",
        )}
      >
        {showImages ? (
          p.image_url ? (
            <MenuImage src={p.image_url} alt="" className="aspect-square w-full" />
          ) : (
            <div
              className="relative flex aspect-[4/3] w-full items-center justify-center"
              style={{
                backgroundColor: tint,
                backgroundImage: "radial-gradient(rgb(255 255 255 / 0.35) 1.2px, transparent 1.6px)",
                backgroundSize: "12px 12px",
              }}
              aria-hidden
            >
              <UtensilsCrossed className="size-8 text-[var(--m-ink)] opacity-25" />
            </div>
          )
        ) : null}
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h3 className="line-clamp-2 leading-snug font-semibold">{name}</h3>
          <div className="mt-auto flex items-center justify-between gap-2">
            <span className="text-sm font-bold tabular">
              {p.is_available ? priceLabel(p, (v) => price(v, p.currency), t.from) : t.soldOut}
            </span>
            <span className="size-9 shrink-0" aria-hidden />
          </div>
        </div>
      </button>
      <QuickAdd p={p} className="absolute end-3 bottom-3" />
    </li>
  );
}

function CompactRow({ p }: { p: PublicProduct }) {
  const { text, price, openProduct, t } = useMenu();
  return (
    <li className="relative">
      <button
        type="button"
        onClick={() => openProduct(p)}
        className={cn("flex w-full items-center gap-3 px-4 py-3 pe-16 text-start", !p.is_available && "opacity-60")}
      >
        <span className="min-w-0 flex-1 font-semibold">{text(p.name_ar, p.name_en)}</span>
        <span className="text-sm font-bold tabular">{p.is_available ? priceLabel(p, (v) => price(v, p.currency), t.from) : t.soldOut}</span>
      </button>
      <QuickAdd p={p} className="absolute end-3 top-1/2 -translate-y-1/2" />
    </li>
  );
}

function BigCard({ p }: { p: PublicProduct }) {
  const { text, price, openProduct, t } = useMenu();
  return (
    <button
      type="button"
      onClick={() => openProduct(p)}
      className="relative w-64 shrink-0 snap-start overflow-hidden rounded-[var(--m-radius-lg)] bg-[var(--m-ink)] text-start text-white"
    >
      {p.image_url ? (
        <MenuImage src={p.image_url} alt="" className="aspect-[4/3] w-full opacity-90" />
      ) : (
        <div
          className="aspect-[4/3] w-full bg-[radial-gradient(110%_80%_at_100%_0%,#f08a3c_0%,var(--m-accent)_50%,#5a1f0b_100%)]"
          style={{ backgroundImage: "radial-gradient(rgb(255 255 255 / 0.14) 1.2px, transparent 1.6px), radial-gradient(110% 80% at 100% 0%, #f08a3c 0%, var(--m-accent) 50%, #5a1f0b 100%)", backgroundSize: "12px 12px, 100% 100%" }}
        />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pt-12">
        <p className="text-lg leading-tight font-bold" style={{ fontFamily: "var(--m-font-display)" }}>
          {text(p.name_ar, p.name_en)}
        </p>
        <p className="mt-1 inline-flex rounded-full bg-white px-2.5 py-0.5 text-sm font-bold text-[var(--m-ink)] tabular">
          {priceLabel(p, (v) => price(v, p.currency), t.from)}
        </p>
      </div>
    </button>
  );
}
