"use client";

import { useMemo, type ReactNode } from "react";
import { MenuManager } from "@/features/menu/menu-manager";
import { ReviewTable } from "@/features/import/review-table";
import { sampleMenu } from "@/features/templates/sample-menu";
import type { OwnerMenu } from "@/server/menu/owner";
import type { ReviewDraft } from "@/lib/ai/extraction";
import { useI18n } from "@/i18n/client";

/**
 * Real dashboard components rendered with illustrative sample content, shown
 * inside a browser frame. `inert` makes them display-only: nothing can be clicked,
 * focused or submitted from the landing page.
 */
function BrowserFrame({ url, children, height = 460, scale = 0.72 }: { url: string; children: ReactNode; height?: number; scale?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_70px_-30px_rgb(29_20_16/0.55)] ring-1 ring-[#1d1410]/10">
      <div className="flex items-center gap-2 border-b border-[#efe6d8] bg-[#faf6ef] px-4 py-2.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-[#e6cfc4]" />
        <span className="size-2.5 rounded-full bg-[#ead9b8]" />
        <span className="size-2.5 rounded-full bg-[#cfdcc2]" />
        <span className="ms-3 truncate rounded-md bg-white px-3 py-0.5 text-xs text-[#8a7a6a]" dir="ltr">
          {url}
        </span>
      </div>
      <div className="relative overflow-hidden bg-canvas" style={{ height }} inert aria-hidden>
        <div className="origin-top-left p-6 rtl:origin-top-right" style={{ width: `${100 / scale}%`, transform: `scale(${scale})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function ownerMenuFromSample(): OwnerMenu {
  const s = sampleMenu();
  const now = new Date(0).toISOString();
  const categories = s.categories.map((c, i) => ({
    id: c.id,
    restaurant_id: s.restaurant.id,
    name_ar: c.name_ar,
    name_en: c.name_en,
    description_ar: c.description_ar,
    description_en: c.description_en,
    image_path: null,
    image_url: null,
    position: i,
    is_active: true,
    created_at: now,
    updated_at: now,
  }));
  const products = s.categories.flatMap((c) =>
    c.products.map((p, i) => ({
      id: p.id,
      restaurant_id: s.restaurant.id,
      category_id: c.id,
      name_ar: p.name_ar,
      name_en: p.name_en,
      description_ar: p.description_ar,
      description_en: p.description_en,
      price: p.price,
      currency: null,
      image_path: null,
      image_url: null,
      is_available: p.is_available,
      is_featured: p.is_featured,
      tags: p.tags,
      position: i,
      created_at: now,
      updated_at: now,
      options: [...p.variants.map((v) => ({ ...v, kind: "variant" as const })), ...p.addons.map((a) => ({ ...a, kind: "addon" as const }))].map((o, j) => ({
        id: o.id,
        restaurant_id: s.restaurant.id,
        product_id: p.id,
        kind: o.kind,
        name_ar: o.name_ar,
        name_en: o.name_en,
        price: o.price,
        position: j,
        created_at: now,
      })),
    })),
  );
  return { categories, products };
}

export function MenuManagerScreen() {
  const { locale } = useI18n();
  const menu = useMemo(() => ownerMenuFromSample(), []);
  return (
    <BrowserFrame url={`tastly.app/${locale}/dashboard/menu`} height={430}>
      <MenuManager menu={menu} currency="IQD" slug="sample" locales={["ar", "en"]} aiConfigured />
    </BrowserFrame>
  );
}

export function VoiceReviewScreen() {
  const { locale } = useI18n();
  const draft = useMemo<ReviewDraft>(() => {
    const item = (id: string, name_ar: string, name_en: string, price: number, extra: Partial<ReviewDraft["items"][number]> = {}) => ({
      id,
      include: true,
      name_ar,
      name_en,
      description_ar: null,
      description_en: null,
      price,
      price_text: String(price),
      category_key: "k1",
      variants: [],
      tags: [],
      confidence: "high" as const,
      issues: [] as ReviewDraft["items"][number]["issues"],
      duplicate_of: null,
      note: null,
      ...extra,
    });
    return {
      categories: [{ key: "k1", name_ar: "البرغر", name_en: "Burgers", existing_id: null }],
      notes: [],
      items: [
        item("v1", "برغر كلاسيك", "Classic burger", 7500),
        item("v2", "برغر دجاج", "Chicken burger", 6500),
        item("v3", "بطاطا مقلية", "Fries", 2500, { category_key: null }),
      ],
    };
  }, []);
  return (
    <BrowserFrame url={`tastly.app/${locale}/dashboard/import`} height={330} scale={0.8}>
      <ReviewTable initial={draft} currency="IQD" onDone={() => {}} onCancel={() => {}} />
    </BrowserFrame>
  );
}
