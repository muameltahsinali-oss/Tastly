import type { Locale } from "./config";

/** Replaces `{name}` placeholders. Unknown placeholders are left intact. */
export function fmt(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

const numberFormatters = new Map<string, Intl.NumberFormat>();

/** Latin digits in both locales: Iraqi menus overwhelmingly print prices in Western digits. */
export function formatNumber(value: number, locale: Locale, options?: Intl.NumberFormatOptions) {
  const key = `${locale}:${JSON.stringify(options ?? {})}`;
  let f = numberFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-US", options);
    numberFormatters.set(key, f);
  }
  return f.format(value);
}

export function formatPercent(ratio: number, locale: Locale, digits = 0) {
  return formatNumber(ratio, locale, { style: "percent", maximumFractionDigits: digits });
}

export function formatDate(iso: string | Date, locale: Locale, options?: Intl.DateTimeFormatOptions) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", {
    dateStyle: "medium",
    ...options,
  }).format(d);
}
