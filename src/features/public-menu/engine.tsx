"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatPrice } from "@/lib/money";
import { pick } from "@/lib/utils";
import type { Messages } from "@/i18n/messages/en";
import { cartTotal, lineKey, type CartLine } from "./order";
import { createTracker, detectSource, type Tracker } from "./tracker";
import type { PublicCategory, PublicMenu, PublicProduct } from "./types";

/**
 * Shared, template-agnostic menu behavior: search, category navigation + scroll spy,
 * product details, WhatsApp cart, language switching and analytics.
 * Templates only render; they never re-implement this logic.
 */

type Strings = Messages["publicMenu"];

export type MenuEngine = {
  menu: PublicMenu;
  locale: "ar" | "en";
  t: Strings;
  preview: boolean;
  text: (ar: string | null | undefined, en: string | null | undefined) => string;
  price: (value: number, currency?: string) => string;
  name: string;
  query: string;
  setQuery: (q: string) => void;
  categories: PublicCategory[];
  featured: PublicProduct[];
  hasResults: boolean;
  activeCategoryId: string | null;
  selectCategory: (id: string) => void;
  selected: PublicProduct | null;
  openProduct: (p: PublicProduct) => void;
  closeProduct: () => void;
  otherLocale: "ar" | "en" | null;
  otherLocaleHref: string | null;
  onSwitchLocale: () => void;
  share: () => Promise<void>;
  cart: {
    enabled: boolean;
    lines: CartLine[];
    count: number;
    total: number;
    open: boolean;
    setOpen: (v: boolean) => void;
    add: (p: PublicProduct, variantId: string | null, addonIds: string[], qty: number) => void;
    setQty: (key: string, qty: number) => void;
    note: string;
    setNote: (v: string) => void;
    markSent: () => void;
  };
  showImages: boolean;
  compact: boolean;
  showFeatured: boolean;
  accent: string | null;
};

const Ctx = createContext<MenuEngine | null>(null);

export function useMenu(): MenuEngine {
  const v = use(Ctx);
  if (!v) throw new Error("useMenu must be used inside <MenuProvider>");
  return v;
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟ̀-ͯ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

/** Nearest scrollable ancestor, or null when the page itself scrolls. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

export function filterCategories(categories: PublicCategory[], query: string): PublicCategory[] {
  const q = normalize(query.trim());
  if (!q) return categories;
  return categories
    .map((c) => ({
      ...c,
      products: c.products.filter((p) =>
        normalize(
          [p.name_ar, p.name_en, p.description_ar, p.description_en, c.name_ar, c.name_en, ...p.tags]
            .filter(Boolean)
            .join(" "),
        ).includes(q),
      ),
    }))
    .filter((c) => c.products.length > 0);
}

export function MenuProvider({
  menu,
  locale,
  strings,
  preview = false,
  children,
}: {
  menu: PublicMenu;
  locale: "ar" | "en";
  strings: Strings;
  preview?: boolean;
  children: ReactNode;
}) {
  const { restaurant } = menu;
  const tracker = useRef<Tracker | null>(null);
  const [query, setQueryState] = useState("");
  const [activeCategoryId, setActive] = useState<string | null>(menu.categories[0]?.id ?? null);
  const [selected, setSelected] = useState<PublicProduct | null>(null);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState("");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollLock = useRef(false);

  // Analytics bootstrap (never in owner preview).
  useEffect(() => {
    if (preview) return;
    const t = createTracker({
      restaurantId: restaurant.id,
      locale,
      source: detectSource(new URLSearchParams(window.location.search), document.referrer),
    });
    tracker.current = t;
    t.track({ type: "menu_view" });
    return () => t.flush();
  }, [preview, restaurant.id, locale]);

  const track = useCallback<Tracker["track"]>((e, o) => tracker.current?.track(e, o), []);

  const text = useCallback((ar: string | null | undefined, en: string | null | undefined) => pick(locale, ar, en), [locale]);
  const price = useCallback(
    (value: number, currency?: string) => formatPrice(value, currency ?? restaurant.currency, locale),
    [locale, restaurant.currency],
  );

  const categories = useMemo(() => filterCategories(menu.categories, query), [menu.categories, query]);
  const featured = useMemo(
    () => (query ? [] : menu.categories.flatMap((c) => c.products.filter((p) => p.is_featured)).slice(0, 8)),
    [menu.categories, query],
  );

  const setQuery = useCallback(
    (q: string) => {
      setQueryState(q);
      if (searchTimer.current) clearTimeout(searchTimer.current);
      const trimmed = q.trim();
      if (trimmed.length >= 2) {
        searchTimer.current = setTimeout(() => track({ type: "search", query: trimmed }, { dedupeMs: 60_000 }), 1200);
      }
    },
    [track],
  );

  // Scroll spy
  useEffect(() => {
    const sections = categories
      .map((c) => document.getElementById(`cat-${c.id}`))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (scrollLock.current) return;
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.slice(4));
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [categories]);

  const selectCategory = useCallback(
    (id: string) => {
      setActive(id);
      track({ type: "category_view", category_id: id === "uncategorized" ? undefined : id }, { dedupeMs: 30_000 });
      const el = document.getElementById(`cat-${id}`);
      if (el) {
        scrollLock.current = true;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const behavior = reduce ? "auto" : "smooth";
        const box = scrollParent(el);
        if (box) {
          // Embedded previews (landing hero, design studio) scroll their own container.
          const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 72;
          box.scrollTo({ top, behavior });
        } else {
          window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior });
        }
        setTimeout(() => (scrollLock.current = false), 700);
      }
    },
    [track],
  );

  const openProduct = useCallback(
    (p: PublicProduct) => {
      setSelected(p);
      track({ type: "product_view", product_id: p.id, category_id: p.category_id ?? undefined }, { dedupeMs: 30_000 });
    },
    [track],
  );

  const otherLocale = restaurant.locales.find((l) => l !== locale) ?? null;
  const otherLocaleHref = otherLocale ? `/${otherLocale}/m/${restaurant.slug}` : null;

  const share = useCallback(async () => {
    const url = `${window.location.origin}/${locale}/m/${restaurant.slug}?src=share`;
    const title = pick(locale, restaurant.name_ar, restaurant.name_en);
    track({ type: "share" });
    try {
      if (navigator.share) await navigator.share({ title, text: strings.shareText.replace("{name}", title), url });
      else await navigator.clipboard.writeText(url);
    } catch {
      /* user cancelled */
    }
  }, [locale, restaurant.slug, restaurant.name_ar, restaurant.name_en, strings.shareText, track]);

  const add = useCallback((p: PublicProduct, variantId: string | null, addonIds: string[], qty: number) => {
    const key = lineKey(p.id, variantId, addonIds);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + qty) } : l));
      return [...prev, { key, product: p, variantId, addonIds, qty }];
    });
  }, []);
  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty: Math.min(99, qty) } : l))));
  }, []);
  const markSent = useCallback(() => {
    for (const l of lines) track({ type: "whatsapp_order", product_id: l.product.id });
    tracker.current?.flush();
  }, [lines, track]);

  const value: MenuEngine = {
    menu,
    locale,
    t: strings,
    preview,
    text,
    price,
    name: pick(locale, restaurant.name_ar, restaurant.name_en),
    query,
    setQuery,
    categories,
    featured,
    hasResults: categories.length > 0,
    activeCategoryId,
    selectCategory,
    selected,
    openProduct,
    closeProduct: () => setSelected(null),
    otherLocale,
    otherLocaleHref,
    onSwitchLocale: () => {
      track({ type: "language_switch" });
      tracker.current?.flush();
    },
    share,
    cart: {
      enabled: restaurant.whatsapp_ordering && Boolean(restaurant.whatsapp),
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      total: cartTotal(lines),
      open: cartOpen,
      setOpen: setCartOpen,
      add,
      setQty,
      note,
      setNote,
      markSent,
    },
    showImages: restaurant.theme.showImages ?? true,
    compact: restaurant.theme.compact ?? false,
    showFeatured: restaurant.theme.showFeatured ?? true,
    accent: restaurant.theme.accent ?? null,
  };

  return <Ctx value={value}>{children}</Ctx>;
}
