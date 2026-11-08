import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Picks the text for the requested locale, falling back to the other language. */
export function pick(
  locale: "ar" | "en",
  ar: string | null | undefined,
  en: string | null | undefined,
): string {
  const primary = locale === "ar" ? ar : en;
  const fallback = locale === "ar" ? en : ar;
  return (primary && primary.trim()) || (fallback && fallback.trim()) || "";
}

export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
