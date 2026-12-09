"use client";

import { Amiri, Lora } from "next/font/google";
import { cn } from "@/lib/utils";
import { fontStack } from "@/lib/fonts";
import { useMenu } from "@/features/public-menu/engine";
import { EmptyMenu, MenuImage, NoResults, SearchField, TemplateRoot, priceLabel } from "@/features/public-menu/shared";
import type { PublicProduct } from "@/features/public-menu/types";
import { CategoryNav, HeaderActions, PoweredBy } from "./common";

const amiri = Amiri({ weight: ["400", "700"], subsets: ["arabic", "latin"], variable: "--f-heritage-amiri", display: "swap" });
const lora = Lora({ weight: ["400", "500", "600"], subsets: ["latin"], variable: "--f-heritage-lora", display: "swap", adjustFontFallback: false });

/**
 * Template 04 — Classic Heritage.
 * Parchment tones, brick and date-palm green, an eight-point-star girih band,
 * arch-framed photography and naskh typography. Warm and traditional.
 */
const vars = {
  "--m-bg": "#f4eadb",
  "--m-surface": "#fbf5ea",
  "--m-ink": "#3b2516",
  "--m-muted": "#7a5d45",
  "--m-muted-bg": "#eadbc4",
  "--m-line": "#d9c3a3",
  "--m-accent": "#9c3d22",
  "--m-accent-ink": "#fff8ee",
  "--m-price": "#9c3d22",
  "--m-radius": "10px",
  "--m-radius-lg": "18px",
  "--m-font-display": `${fontStack(amiri)}, Georgia, serif`,
  "--m-font-body": `${fontStack(lora)}, ${fontStack(amiri)}, Georgia, serif`,
};

/** Repeating eight-point star band (khatam), drawn inline so it scales crisply. */
function GirihBand({ className }: { className?: string }) {
  return (
    <svg className={cn("h-5 w-full text-[var(--m-accent)]", className)} aria-hidden preserveAspectRatio="none">
      <defs>
        <pattern id="khatam" width="28" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M14 2 16.6 7.4 22 10 16.6 12.6 14 18 11.4 12.6 6 10 11.4 7.4Z M14 5.2 9.2 10 14 14.8 18.8 10Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
          <circle cx="0" cy="10" r="1.4" fill="#2f5d50" />
          <circle cx="28" cy="10" r="1.4" fill="#2f5d50" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#khatam)" />
    </svg>
  );
}

function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5 text-[var(--m-accent)]", className)} aria-hidden>
      <path d="M12 1 15 6.8 21.3 6 20 12l1.3 6-6.3-.8L12 23l-3-5.8-6.3.8L4 12 2.7 6 9 6.8Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="12" cy="12" r="2.2" fill="#2f5d50" />
    </svg>
  );
}

export function HeritageTemplate() {
  const { menu, text, categories, featured, showFeatured, compact, t } = useMenu();
  const r = menu.restaurant;
  const description = text(r.description_ar, r.description_en);
  return (
    <TemplateRoot vars={vars} className={cn(amiri.variable, lora.variable)}>
      <div className="mx-auto max-w-4xl px-3 pt-3 sm:px-6 sm:pt-6">
        <header className="rounded-[var(--m-radius-lg)] border-2 border-[var(--m-line)] bg-[var(--m-surface)] p-1.5">
          <div className="rounded-[calc(var(--m-radius-lg)-4px)] border border-[var(--m-line)]">
            <GirihBand className="mt-2" />
            <div className="flex justify-center px-3 pt-3">
              <HeaderActions
                className="justify-center"
                buttonClassName="h-9 rounded-full border border-[var(--m-line)] px-3 text-[var(--m-ink)] hover:border-[var(--m-accent)]"
              />
            </div>
            <div className="px-5 pt-6 pb-8 text-center">
              {r.logo_url ? (
                <div className="mx-auto mb-5 flex size-24 items-center justify-center rounded-full border-2 border-[var(--m-accent)] bg-[var(--m-bg)] p-1.5">
                  <MenuImage src={r.logo_url} alt="" className="size-full rounded-full object-contain" priority />
                </div>
              ) : (
                <Star className="mx-auto mb-4 size-8" />
              )}
              <h1 className="text-5xl leading-tight font-bold sm:text-6xl" style={{ fontFamily: "var(--m-font-display)" }}>
                {text(r.name_ar, r.name_en)}
              </h1>
              {description ? <p className="mx-auto mt-3 max-w-lg text-[16px] leading-relaxed text-[var(--m-muted)]">{description}</p> : null}
              {r.address ? <p className="mt-2 text-sm text-[var(--m-muted)]">{r.address}</p> : null}
            </div>
            {r.cover_url ? (
              <div className="px-4 pb-4">
                <MenuImage src={r.cover_url} alt="" className="aspect-[16/7] w-full rounded-t-[999px] rounded-b-[var(--m-radius)] border border-[var(--m-line)]" priority />
              </div>
            ) : null}
            <GirihBand className="mb-2" />
          </div>
        </header>

        <div className="sticky top-0 z-30 -mx-3 bg-[var(--m-bg)]/95 px-3 py-2 backdrop-blur sm:-mx-6 sm:px-6">
          <SearchField className="rounded-[var(--m-radius)] border border-[var(--m-line)] bg-[var(--m-surface)]" />
          <CategoryNav
            className="-mx-3 mt-2 sm:-mx-6"
            itemClassName="rounded-[var(--m-radius)] border border-[var(--m-line)] bg-[var(--m-surface)] px-4 py-1.5 text-[15px]"
            activeClassName="!border-[var(--m-accent)] !bg-[var(--m-accent)] !text-[var(--m-accent-ink)]"
          />
        </div>

        <main className="pb-28">
          <EmptyMenu />
          <NoResults />
          {showFeatured && featured.length ? (
            <section aria-labelledby="featured-h" className="pt-8">
              <SectionTitle id="featured-h">{t.featured}</SectionTitle>
              <div className="-mx-3 mt-5 flex snap-x scroll-px-3 gap-4 overflow-x-auto px-3 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6">
                {featured.map((p) => (
                  <ArchCard key={p.id} p={p} />
                ))}
              </div>
            </section>
          ) : null}

          {categories.map((c) => (
            <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-32 pt-10">
              <SectionTitle id={`h-${c.id}`}>{text(c.name_ar, c.name_en)}</SectionTitle>
              {text(c.description_ar, c.description_en) ? (
                <p className="mt-2 text-center text-[15px] text-[var(--m-muted)]">{text(c.description_ar, c.description_en)}</p>
              ) : null}
              <ul className={cn("mt-5 grid", compact ? "gap-2" : "gap-3 sm:grid-cols-2")}>
                {c.products.map((p) => (
                  <Item key={p.id} p={p} compact={compact} />
                ))}
              </ul>
            </section>
          ))}
        </main>
        <PoweredBy className="text-[var(--m-muted)]" />
      </div>
    </TemplateRoot>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-[var(--m-line)]" aria-hidden />
      <Star />
      <h2 id={id} className="text-3xl font-bold" style={{ fontFamily: "var(--m-font-display)" }}>
        {children}
      </h2>
      <Star />
      <span className="h-px flex-1 bg-[var(--m-line)]" aria-hidden />
    </div>
  );
}

function Item({ p, compact }: { p: PublicProduct; compact: boolean }) {
  const { text, price, openProduct, showImages, t } = useMenu();
  const description = text(p.description_ar, p.description_en);
  return (
    <li>
      <button
        type="button"
        onClick={() => openProduct(p)}
        className={cn(
          "flex h-full w-full gap-3 rounded-[var(--m-radius)] border border-[var(--m-line)] bg-[var(--m-surface)] p-3 text-start shadow-[inset_0_0_0_3px_var(--m-surface),inset_0_0_0_4px_var(--m-line)] transition-colors hover:border-[var(--m-accent)]",
          !p.is_available && "opacity-60",
        )}
      >
        {showImages && p.image_url && !compact ? (
          <MenuImage src={p.image_url} alt="" className="h-24 w-20 shrink-0 rounded-t-[999px] rounded-b-md border border-[var(--m-line)]" />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-xl leading-snug font-bold" style={{ fontFamily: "var(--m-font-display)" }}>
              {text(p.name_ar, p.name_en)}
            </h3>
            <span className="mt-0.5 shrink-0 rounded-full border border-[var(--m-accent)]/40 bg-[var(--m-bg)] px-2.5 py-0.5 text-sm font-semibold text-[var(--m-price)] tabular">
              {priceLabel(p, (v) => price(v, p.currency), t.from)}
            </span>
          </div>
          {!compact && description ? <p className="mt-1 line-clamp-2 text-[15px] leading-relaxed text-[var(--m-muted)]">{description}</p> : null}
          {!p.is_available ? <p className="mt-auto pt-1 text-sm font-semibold text-[var(--m-accent)]">{t.soldOut}</p> : null}
        </div>
      </button>
    </li>
  );
}

function ArchCard({ p }: { p: PublicProduct }) {
  const { text, price, openProduct, t } = useMenu();
  return (
    <button type="button" onClick={() => openProduct(p)} className="w-40 shrink-0 snap-start text-center">
      <div className="rounded-t-[999px] rounded-b-[var(--m-radius)] border-2 border-[var(--m-line)] bg-[var(--m-surface)] p-1.5">
        {p.image_url ? (
          <MenuImage src={p.image_url} alt="" className="aspect-[3/4] w-full rounded-t-[999px] rounded-b-md" />
        ) : (
          <div className="flex aspect-[3/4] w-full items-center justify-center rounded-t-[999px] rounded-b-md bg-[var(--m-muted-bg)]">
            <Star className="size-8" />
          </div>
        )}
      </div>
      <p className="mt-2 text-lg leading-tight font-bold" style={{ fontFamily: "var(--m-font-display)" }}>
        {text(p.name_ar, p.name_en)}
      </p>
      <p className="text-sm text-[var(--m-price)] tabular">{priceLabel(p, (v) => price(v, p.currency), t.from)}</p>
    </button>
  );
}
