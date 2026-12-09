"use client";

import { Cormorant_Garamond, Reem_Kufi } from "next/font/google";
import { cn } from "@/lib/utils";
import { fontStack } from "@/lib/fonts";
import { useMenu } from "@/features/public-menu/engine";
import { EmptyMenu, MenuImage, NoResults, SearchField, TemplateRoot, priceLabel } from "@/features/public-menu/shared";
import type { PublicProduct } from "@/features/public-menu/types";
import { CategoryNav, HeaderActions, PoweredBy } from "./common";

const cormorant = Cormorant_Garamond({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--f-luxury-serif", display: "swap", adjustFontFallback: false });
const reem = Reem_Kufi({ weight: ["400", "500", "600"], subsets: ["arabic", "latin"], variable: "--f-luxury-kufi", display: "swap" });

/**
 * Template 03 — Luxury Dark.
 * Near-black canvas, warm ivory type, muted gold accents, centered composition,
 * hairline ornaments and generous rhythm. Motion is limited to a subtle fade.
 */
const vars = {
  "--m-bg": "#0e0d0b",
  "--m-surface": "#17150f",
  "--m-ink": "#f1eadb",
  "--m-muted": "#a39a88",
  "--m-muted-bg": "#26221a",
  "--m-line": "#2e2a21",
  "--m-accent": "#c8a35f",
  "--m-accent-ink": "#14120d",
  "--m-price": "#d8b878",
  "--m-radius": "2px",
  "--m-radius-lg": "6px",
  "--m-font-display": `${fontStack(cormorant)}, ${fontStack(reem)}, Georgia, serif`,
  "--m-font-body": "var(--font-inter), var(--font-plex-arabic), system-ui, sans-serif",
};

function Ornament({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3 text-[var(--m-accent)]", className)} aria-hidden>
      <span className="h-px w-12 bg-gradient-to-l from-[var(--m-accent)] to-transparent rtl:bg-gradient-to-r" />
      <svg viewBox="0 0 20 20" className="size-3">
        <path d="M10 0 12.5 7.5 20 10 12.5 12.5 10 20 7.5 12.5 0 10 7.5 7.5Z" fill="currentColor" />
      </svg>
      <span className="h-px w-12 bg-gradient-to-r from-[var(--m-accent)] to-transparent rtl:bg-gradient-to-l" />
    </div>
  );
}

export function LuxuryTemplate() {
  const { menu, text, categories, featured, showFeatured, compact, t, locale } = useMenu();
  const r = menu.restaurant;
  const description = text(r.description_ar, r.description_en);
  return (
    <TemplateRoot vars={vars} className={cn(cormorant.variable, reem.variable)}>
      <header className="relative isolate overflow-hidden">
        {r.cover_url ? (
          <>
            <MenuImage src={r.cover_url} alt="" className="absolute inset-0 -z-10 h-full w-full opacity-60" priority />
            <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0e0d0b]/40 via-[#0e0d0b]/70 to-[#0e0d0b]" aria-hidden />
          </>
        ) : null}
        <div className="mx-auto flex max-w-4xl justify-end px-4 pt-4">
          <HeaderActions buttonClassName="h-9 border border-[var(--m-line)] bg-black/30 px-3 text-[var(--m-ink)] backdrop-blur hover:border-[var(--m-accent)]" />
        </div>
        <div className="mx-auto max-w-2xl px-6 pt-14 pb-16 text-center sm:pt-24 sm:pb-24">
          {r.logo_url ? (
            <MenuImage src={r.logo_url} alt="" className="mx-auto mb-8 size-20 rounded-full object-contain ring-1 ring-[var(--m-accent)]/60" priority />
          ) : null}
          <h1
            className={cn("text-5xl leading-tight font-medium sm:text-7xl", locale === "en" && "tracking-[0.04em]")}
            style={{ fontFamily: "var(--m-font-display)" }}
          >
            {text(r.name_ar, r.name_en)}
          </h1>
          <Ornament className="mt-6" />
          {description ? <p className="mx-auto mt-6 max-w-md text-[15px] leading-relaxed text-[var(--m-muted)]">{description}</p> : null}
        </div>
      </header>

      <div className="sticky top-0 z-30 border-y border-[var(--m-line)] bg-[var(--m-bg)]/90 backdrop-blur">
        <div className="mx-auto max-w-4xl">
          <SearchField className="border-b border-[var(--m-line)]" inputClassName="text-[var(--m-ink)]" />
          <CategoryNav
            className="py-1"
            itemClassName={cn(
              "px-3 py-2.5 text-[13px] text-[var(--m-muted)] hover:text-[var(--m-ink)] border-b border-transparent",
              locale === "en" && "uppercase tracking-[0.18em] text-xs",
            )}
            activeClassName="!text-[var(--m-accent)] !border-[var(--m-accent)]"
          />
        </div>
      </div>

      <main className="mx-auto max-w-4xl px-5 pb-28">
        <EmptyMenu />
        <NoResults />
        {showFeatured && featured.length ? (
          <section aria-labelledby="featured-h" className="pt-16">
            <h2
              id="featured-h"
              className="text-center text-3xl text-[var(--m-accent)]"
              style={{ fontFamily: "var(--m-font-display)" }}
            >
              {t.featured}
            </h2>
            <Ornament className="mt-3" />
            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {featured.slice(0, 3).map((p) => (
                <Signature key={p.id} p={p} />
              ))}
            </div>
          </section>
        ) : null}

        {categories.map((c) => (
          <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-28 pt-20">
            <h2 id={`h-${c.id}`} className="text-center text-4xl font-medium" style={{ fontFamily: "var(--m-font-display)" }}>
              {text(c.name_ar, c.name_en)}
            </h2>
            <Ornament className="mt-4" />
            {text(c.description_ar, c.description_en) ? (
              <p className="mx-auto mt-4 max-w-md text-center text-sm text-[var(--m-muted)] italic">{text(c.description_ar, c.description_en)}</p>
            ) : null}
            <ul className={cn("mt-10 grid gap-x-12", compact ? "gap-y-4 sm:grid-cols-2" : "gap-y-8 sm:grid-cols-2")}>
              {c.products.map((p) => (
                <Row key={p.id} p={p} compact={compact} />
              ))}
            </ul>
          </section>
        ))}
      </main>
      <PoweredBy className="text-[var(--m-muted)]" />
    </TemplateRoot>
  );
}

function Row({ p, compact }: { p: PublicProduct; compact: boolean }) {
  const { text, price, openProduct, showImages, t } = useMenu();
  const description = text(p.description_ar, p.description_en);
  return (
    <li className="m-fade">
      <button
        type="button"
        onClick={() => openProduct(p)}
        className={cn("group flex w-full items-start gap-4 text-start", !p.is_available && "opacity-50")}
      >
        {showImages && p.image_url && !compact ? (
          <MenuImage src={p.image_url} alt="" className="size-20 shrink-0 rounded-full ring-1 ring-[var(--m-line)] group-hover:ring-[var(--m-accent)]" />
        ) : null}
        <div className="min-w-0 flex-1 border-b border-[var(--m-line)] pb-4">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-xl font-medium group-hover:text-[var(--m-accent)]" style={{ fontFamily: "var(--m-font-display)" }}>
              {text(p.name_ar, p.name_en)}
            </h3>
            <span className="shrink-0 text-[15px] text-[var(--m-price)] tabular">
              {priceLabel(p, (v) => price(v, p.currency), t.from)}
            </span>
          </div>
          {!compact && description ? <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--m-muted)] italic">{description}</p> : null}
          {!p.is_available ? <p className="mt-1 text-[11px] tracking-[0.2em] text-[var(--m-accent)] uppercase">{t.soldOut}</p> : null}
        </div>
      </button>
    </li>
  );
}

function Signature({ p }: { p: PublicProduct }) {
  const { text, price, openProduct, t } = useMenu();
  return (
    <button type="button" onClick={() => openProduct(p)} className="group text-center">
      {p.image_url ? (
        <div className="overflow-hidden rounded-[var(--m-radius-lg)] ring-1 ring-[var(--m-line)]">          <MenuImage src={p.image_url} alt="" className="aspect-[3/4] w-full transition-transform duration-700 group-hover:scale-105" />
        </div>
      ) : (
        <Ornament className="mb-1" />
      )}
      <p className="mt-4 text-xl" style={{ fontFamily: "var(--m-font-display)" }}>
        {text(p.name_ar, p.name_en)}
      </p>
      <p className="mt-1 text-sm text-[var(--m-price)] tabular">{priceLabel(p, (v) => price(v, p.currency), t.from)}</p>
    </button>
  );
}
