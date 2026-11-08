"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Languages, MapPin, Phone, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMenu } from "@/features/public-menu/engine";
import type { PublicCategory } from "@/features/public-menu/types";

/** Language / share / call / directions controls. Templates choose the styling. */
export function HeaderActions({ buttonClassName, className }: { buttonClassName?: string; className?: string }) {
  const { otherLocale, otherLocaleHref, onSwitchLocale, share, t, menu, preview } = useMenu();
  const r = menu.restaurant;
  const btn = cn("inline-flex h-10 items-center gap-1.5 px-3 text-sm font-medium", buttonClassName);
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {otherLocale && otherLocaleHref ? (
        preview ? (
          <span className={btn} lang={otherLocale}>
            <Languages className="size-4" aria-hidden />
            {otherLocale === "ar" ? "العربية" : "English"}
          </span>
        ) : (
          <Link href={otherLocaleHref} onClick={onSwitchLocale} hrefLang={otherLocale} lang={otherLocale} className={btn}>
            <Languages className="size-4" aria-hidden />
            {otherLocale === "ar" ? "العربية" : "English"}
          </Link>
        )
      ) : null}
      {r.phone ? (
        <a href={`tel:${r.phone.replace(/[^+0-9]/g, "")}`} className={btn}>
          <Phone className="size-4" aria-hidden />
          <span className="max-sm:sr-only">{t.call}</span>
        </a>
      ) : null}
      {r.maps_url ? (
        <a href={r.maps_url} target="_blank" rel="noopener noreferrer" className={btn}>
          <MapPin className="size-4" aria-hidden />
          <span className="max-sm:sr-only">{t.directions}</span>
        </a>
      ) : null}
      <button type="button" onClick={() => void share()} className={btn}>
        <Share2 className="size-4" aria-hidden />
        <span className="max-sm:sr-only">{t.share}</span>
      </button>
    </div>
  );
}

/** Accessible horizontal category navigation; visual style is per template. */
export function CategoryNav({
  className,
  itemClassName,
  activeClassName,
  colorFor,
}: {
  className?: string;
  itemClassName: string;
  activeClassName: string;
  colorFor?: (index: number) => string;
}) {
  const { categories, activeCategoryId, selectCategory, text, t } = useMenu();
  const navRef = useRef<HTMLElement>(null);
  // Keep the active chip visible inside the horizontally scrolling nav.
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!nav || !el) return;
    const navBox = nav.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (box.left < navBox.left + 16 || box.right > navBox.right - 16) {
      nav.scrollBy({ left: box.left - navBox.left - (navBox.width - box.width) / 2, behavior: "smooth" });
    }
  }, [activeCategoryId]);
  if (categories.length < 2) return null;
  return (
    <nav ref={navRef} aria-label={t.all} className={cn("overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      <ul className="mx-auto flex w-max items-center gap-1.5 px-4">
        {categories.map((c: PublicCategory, i) => {
          const active = c.id === activeCategoryId;
          return (
            <li key={c.id}>
              <a
                href={`#cat-${c.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  selectCategory(c.id);
                }}
                aria-current={active ? "true" : undefined}
                className={cn("block whitespace-nowrap transition-colors", itemClassName, active && activeClassName)}
                style={colorFor && active ? { backgroundColor: colorFor(i) } : undefined}
              >
                {text(c.name_ar, c.name_en)}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PoweredBy({ className }: { className?: string }) {
  const { t } = useMenu();
  return (
    <footer className={cn("px-4 py-10 text-center text-xs opacity-60", className)}>
      <Link href="/" className="hover:underline">
        {t.poweredBy}
      </Link>
    </footer>
  );
}
