"use client";

import { Instrument_Serif, Noto_Naskh_Arabic } from "next/font/google";
import { cn } from "@/lib/utils";
import { fontStack } from "@/lib/fonts";
import { useMenu } from "@/features/public-menu/engine";
import { EmptyMenu, MenuImage, NoResults, SearchField, TemplateRoot, priceLabel } from "@/features/public-menu/shared";
import type { PublicProduct } from "@/features/public-menu/types";
import { CategoryNav, HeaderActions, PoweredBy } from "./common";

const serif = Instrument_Serif({ weight: "400", subsets: ["latin"], variable: "--f-editorial-serif", display: "swap", adjustFontFallback: false });
const naskh = Noto_Naskh_Arabic({ weight: ["500", "600"], subsets: ["arabic"], variable: "--f-editorial-naskh", display: "swap" });

/**
 * Template 01 — Minimal Editorial.
 * Paper background, a single typographic column, dotted price leaders,
 * numbered sections. Photography is small and restrained.
 */
const vars = {
  "--m-bg": "#fbfaf7",
  "--m-surface": "#ffffff",
  "--m-ink": "#161512",
  "--m-muted": "#6f6a62",
  "--m-muted-bg": "#f0ede7",
  "--m-line": "#e6e1d8",
  "--m-accent": "#161512",
  "--m-accent-ink": "#ffffff",
  "--m-price": "#161512",
  "--m-radius": "4px",
  "--m-radius-lg": "10px",
  "--m-font-display": `${fontStack(serif)}, ${fontStack(naskh)}, Georgia, serif`,
  "--m-font-body": "var(--font-inter), var(--font-plex-arabic), system-ui, sans-serif",
};

export function EditorialTemplate() {
  const { menu, text, categories, featured, showFeatured, compact, t, locale } = useMenu();
  const r = menu.restaurant;
  const description = text(r.description_ar, r.description_en);
  return (
    <TemplateRoot vars={vars} className={cn(serif.variable, naskh.variable)}>
      <div className="mx-auto max-w-3xl">
        <header className="px-5 pt-8 pb-6 sm:px-8 sm:pt-14">
          <div className="flex items-center justify-between gap-4">
            {r.logo_url ? (
              <MenuImage src={r.logo_url} alt="" className="size-12 rounded-full object-contain" priority />
            ) : (
              <span />
            )}
            <HeaderActions buttonClassName="rounded-full border border-[var(--m-line)] hover:bg-[var(--m-muted-bg)] h-9 px-3" />
          </div>
          <p className="mt-10 text-xs font-medium tracking-[0.2em] text-[var(--m-muted)] uppercase">
            {locale === "ar" ? "قائمة الطعام" : "Menu"}
          </p>
          <h1
            className="mt-2 text-5xl leading-[1.05] sm:text-7xl"
            style={{ fontFamily: "var(--m-font-display)" }}
          >
            {text(r.name_ar, r.name_en)}
          </h1>
          {description ? <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--m-muted)]">{description}</p> : null}
          {r.cover_url ? (
            <MenuImage src={r.cover_url} alt="" className="mt-8 aspect-[16/7] w-full rounded-[var(--m-radius)]" priority />
          ) : null}
        </header>

        <div className="sticky top-0 z-30 border-y border-[var(--m-line)] bg-[var(--m-bg)]/95 backdrop-blur">
          <div className="px-1 sm:px-4">
            <SearchField className="border-b border-[var(--m-line)]" />
            <CategoryNav
              className="py-1"
              itemClassName="px-2 py-2.5 text-sm text-[var(--m-muted)] hover:text-[var(--m-ink)] border-b-2 border-transparent"
              activeClassName="!text-[var(--m-ink)] !border-[var(--m-ink)]"
            />
          </div>
        </div>

        <main className="px-5 pb-24 sm:px-8">
          <EmptyMenu />
          <NoResults />

          {showFeatured && featured.length ? (
            <section aria-labelledby="featured-h" className="pt-12">
              <h2 id="featured-h" className="text-xs font-medium tracking-[0.2em] text-[var(--m-muted)] uppercase">
                {t.featured}
              </h2>
              <div className="-mx-5 mt-4 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8">
                {featured.map((p) => (
                  <FeaturedCard key={p.id} p={p} />
                ))}
              </div>
            </section>
          ) : null}

          {categories.map((c, i) => (
            <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-28 pt-14">
              <div className="flex items-baseline gap-4 border-b border-[var(--m-ink)] pb-3">
                <span className="text-sm tabular text-[var(--m-muted)]">{String(i + 1).padStart(2, "0")}</span>
                <h2 id={`h-${c.id}`} className="text-3xl sm:text-4xl" style={{ fontFamily: "var(--m-font-display)" }}>
                  {text(c.name_ar, c.name_en)}
                </h2>
              </div>
              {text(c.description_ar, c.description_en) ? (
                <p className="mt-3 text-sm text-[var(--m-muted)]">{text(c.description_ar, c.description_en)}</p>
              ) : null}
              <ul className={cn("divide-y divide-[var(--m-line)]", compact ? "mt-1" : "mt-2")}>
                {c.products.map((p) => (
                  <ProductRow key={p.id} p={p} compact={compact} />
                ))}
              </ul>
            </section>
          ))}
        </main>
        <PoweredBy className="border-t border-[var(--m-line)]" />
      </div>
    </TemplateRoot>
  );
}

function ProductRow({ p, compact }: { p: PublicProduct; compact: boolean }) {
  const { text, price, openProduct, showImages, t } = useMenu();
  const name = text(p.name_ar, p.name_en);
  const description = text(p.description_ar, p.description_en);
  return (
    <li>
      <button
        type="button"
        onClick={() => openProduct(p)}
        className={cn(
          "group flex w-full items-start gap-4 text-start",
          compact ? "py-3" : "py-5",
          !p.is_available && "opacity-55",
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[17px] font-medium group-hover:underline group-hover:underline-offset-4">{name}</h3>
            <span aria-hidden className="mb-1 min-w-6 flex-1 border-b border-dotted border-[var(--m-muted)]/50" />
            <span className="shrink-0 text-[15px] tabular">{priceLabel(p, (v) => price(v, p.currency), t.from)}</span>
          </div>
          {!compact && description ? (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--m-muted)]">{description}</p>
          ) : null}
          {!p.is_available ? <p className="mt-1 text-xs font-medium tracking-wide uppercase">{t.soldOut}</p> : null}
        </div>
        {showImages && p.image_url && !compact ? (
          <MenuImage src={p.image_url} alt="" className="size-20 shrink-0 rounded-[var(--m-radius)] grayscale-[15%]" />
        ) : null}
      </button>
    </li>
  );
}

function FeaturedCard({ p }: { p: PublicProduct }) {
  const { text, price, openProduct, showImages, t } = useMenu();
  return (
    <button type="button" onClick={() => openProduct(p)} className="w-44 shrink-0 snap-start text-start sm:w-52">
      {showImages && p.image_url ? (
        <MenuImage src={p.image_url} alt="" className="aspect-[4/5] w-full rounded-[var(--m-radius)]" />
      ) : (
        <div className="flex aspect-[4/5] w-full items-end rounded-[var(--m-radius)] bg-[var(--m-muted-bg)] p-3">
          <span className="text-2xl leading-tight" style={{ fontFamily: "var(--m-font-display)" }}>
            {text(p.name_ar, p.name_en)}
          </span>
        </div>
      )}
      <p className="mt-2 text-[15px] font-medium">{text(p.name_ar, p.name_en)}</p>
      <p className="text-sm tabular text-[var(--m-muted)]">{priceLabel(p, (v) => price(v, p.currency), t.from)}</p>
    </button>
  );
}
