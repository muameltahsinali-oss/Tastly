import type { Locale } from "@/i18n/config";

export function publicSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Canonical public menu URL. `src=qr` lets analytics attribute QR scans. */
export function menuUrl(slug: string, locale: Locale, opts?: { qr?: boolean }): string {
  const url = `${publicSiteUrl()}/${locale}/m/${slug}`;
  return opts?.qr ? `${url}?src=qr` : url;
}

/** Short link that redirects to the restaurant's default language. */
export function shortMenuUrl(slug: string): string {
  return `${publicSiteUrl()}/m/${slug}`;
}

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/menu-media/${path}`;
}
