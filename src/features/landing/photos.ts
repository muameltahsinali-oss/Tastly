import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Landing-page photo slots. Drop a file with the listed name into `public/landing/`
 * and it replaces the designed fallback automatically (no code change). Any of
 * .jpg / .jpeg / .webp / .png works. See docs/LANDING_PHOTOS.md for sizes.
 */
export const PHOTO_SLOTS = {
  hero: { file: "hero", alt: { ar: "مائدة مشويات عراقية", en: "A table of Iraqi grills" } },
  grill: { file: "grill", alt: { ar: "مشويات على الفحم", en: "Charcoal grills" } },
  burger: { file: "burger", alt: { ar: "برغر سماش", en: "Smash burger" } },
  coffee: { file: "coffee", alt: { ar: "قهوة مختصة", en: "Specialty coffee" } },
  fine: { file: "fine-dining", alt: { ar: "طبق فاخر", en: "A fine-dining plate" } },
  table: { file: "table", alt: { ar: "رمز QR على طاولة مطعم", en: "A QR code on a restaurant table" } },
} as const;

export type PhotoSlot = keyof typeof PHOTO_SLOTS;
export type ResolvedPhoto = { src: string | null; alt: string };

const EXTENSIONS = ["jpg", "jpeg", "webp", "png"];

export function resolvePhoto(slot: PhotoSlot, locale: "ar" | "en"): ResolvedPhoto {
  const { file, alt } = PHOTO_SLOTS[slot];
  for (const ext of EXTENSIONS) {
    if (existsSync(join(process.cwd(), "public", "landing", `${file}.${ext}`))) {
      return { src: `/landing/${file}.${ext}`, alt: alt[locale] };
    }
  }
  return { src: null, alt: alt[locale] };
}
