export const SLUG_PATTERN = /^[a-z0-9]([a-z0-9-]{1,46}[a-z0-9])$/;

export const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "auth", "dashboard", "login", "signup", "logout", "onboarding",
  "settings", "account", "m", "menu", "menus", "help", "support", "about", "pricing",
  "terms", "privacy", "tastly", "static", "assets", "public", "www", "mail", "blog",
]);

const ARABIC_TO_LATIN: Record<string, string> = {
  ا: "a", أ: "a", إ: "e", آ: "a", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh",
  د: "d", ذ: "th", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z",
  ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k", گ: "g", ل: "l", م: "m", ن: "n", ه: "h",
  ة: "a", و: "w", ي: "y", ى: "a", ئ: "e", ؤ: "o", ء: "", چ: "ch", پ: "p", ڤ: "v",
};

/** Builds a URL slug from an English or Arabic name. */
export function slugify(input: string): string {
  const transliterated = Array.from(input.normalize("NFKD"))
    .map((ch) => ARABIC_TO_LATIN[ch] ?? ch)
    .join("")
    .replace(/[ً-ٰٟ]/g, "") // Arabic diacritics
    .replace(/[̀-ͯ]/g, ""); // Latin diacritics
  return transliterated
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !RESERVED_SLUGS.has(slug);
}

/** Produces a valid slug candidate, appending a short suffix when needed. */
export function slugCandidate(name: string, suffix?: string): string {
  let base = slugify(name);
  if (base.length < 3) base = `menu${base ? `-${base}` : ""}`;
  if (RESERVED_SLUGS.has(base)) base = `${base}-menu`;
  if (!suffix) return base;
  return `${base.slice(0, 47 - suffix.length)}-${suffix}`;
}
