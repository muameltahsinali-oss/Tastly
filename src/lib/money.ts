/**
 * Price parsing and formatting.
 * Prices are stored as numeric(14,3). Currencies without minor units (IQD) are shown
 * without decimals. Input may contain Arabic-Indic digits, thousands separators,
 * Arabic decimal separators and currency words — all common in Iraqi menus.
 */

export const CURRENCIES = [
  { code: "IQD", decimals: 0, symbolAr: "د.ع", symbolEn: "IQD" },
  { code: "USD", decimals: 2, symbolAr: "$", symbolEn: "$" },
  { code: "EUR", decimals: 2, symbolAr: "€", symbolEn: "€" },
  { code: "SAR", decimals: 2, symbolAr: "ر.س", symbolEn: "SAR" },
  { code: "AED", decimals: 2, symbolAr: "د.إ", symbolEn: "AED" },
  { code: "KWD", decimals: 3, symbolAr: "د.ك", symbolEn: "KWD" },
  { code: "JOD", decimals: 3, symbolAr: "د.أ", symbolEn: "JOD" },
  { code: "TRY", decimals: 2, symbolAr: "₺", symbolEn: "₺" },
  { code: "EGP", decimals: 2, symbolAr: "ج.م", symbolEn: "EGP" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
export const MAX_PRICE = 99_999_999_999;

export function currencyInfo(code: string) {
  return CURRENCIES.find((c) => c.code === code) ?? { code, decimals: 2, symbolAr: code, symbolEn: code };
}

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

export function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => {
    const i = ARABIC_INDIC.indexOf(d);
    return String(i >= 0 ? i : PERSIAN.indexOf(d));
  });
}

/**
 * Parses a user/AI supplied price. Returns null if it cannot be parsed unambiguously.
 * "7,500" -> 7500, "7.500 د.ع" -> 7500 (dot as thousands sep when followed by exactly 3 digits
 * and currency has no decimals), "2.5" -> 2.5, "٧٥٠٠" -> 7500, "7500 دينار" -> 7500.
 * Shorthand like "7.5 الف" (thousand) -> 7500.
 */
export function parsePrice(raw: unknown, currency = "IQD"): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 && raw <= MAX_PRICE ? round(raw, currency) : null;
  if (typeof raw !== "string") return null;
  let s = normalizeDigits(raw).trim().toLowerCase();
  if (!s) return null;
  const thousand = /(الف|ألف|آلاف|الاف|k\b|thousand)/.test(s);
  s = s.replace(/٬/g, ",").replace(/٫/g, ".");
  s = s.replace(/[^0-9.,]/g, "");
  if (!s || !/[0-9]/.test(s)) return null;

  const decimals = currencyInfo(currency).decimals;
  let value: number;
  const commaCount = (s.match(/,/g) || []).length;
  const dotCount = (s.match(/\./g) || []).length;

  if (commaCount > 0 && dotCount > 0) {
    // the last separator is the decimal separator
    const lastComma = s.lastIndexOf(",");
    const lastDot = s.lastIndexOf(".");
    const decSep = lastComma > lastDot ? "," : ".";
    const thouSep = decSep === "," ? "." : ",";
    value = Number(s.split(thouSep).join("").replace(decSep, "."));
  } else if (commaCount > 0) {
    // "7,500" thousands; "2,5" decimal (only if not exactly 3 trailing digits)
    const parts = s.split(",");
    const isThousands = parts.slice(1).every((p) => p.length === 3);
    value = Number(isThousands ? parts.join("") : s.replace(",", "."));
  } else if (dotCount > 1) {
    value = Number(s.split(".").join(""));
  } else if (dotCount === 1) {
    const [, frac] = s.split(".");
    // "7.500" in a zero-decimal currency is a thousands separator unless "thousand" word used
    value = decimals === 0 && frac.length === 3 && !thousand ? Number(s.replace(".", "")) : Number(s);
  } else {
    value = Number(s);
  }

  if (!Number.isFinite(value)) return null;
  if (thousand && value < 1000) value *= 1000;
  if (value < 0 || value > MAX_PRICE) return null;
  return round(value, currency);
}

function round(value: number, currency: string) {
  const d = Math.min(3, currencyInfo(currency).decimals);
  const f = 10 ** d;
  return Math.round(value * f) / f;
}

export function formatPrice(value: number, currency: string, locale: "ar" | "en"): string {
  const info = currencyInfo(currency);
  const n = new Intl.NumberFormat(locale === "ar" ? "ar-IQ-u-nu-latn" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: info.decimals,
  }).format(value);
  const symbol = locale === "ar" ? info.symbolAr : info.symbolEn;
  if (symbol === "$" || symbol === "€" || symbol === "₺") return locale === "ar" ? `${n} ${symbol}` : `${symbol}${n}`;
  return `${n} ${symbol}`;
}
