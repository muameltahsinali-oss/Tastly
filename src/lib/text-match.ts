/** Name normalization + fuzzy matching for duplicate detection (Arabic-aware). */

export function normalizeName(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟـ]/g, "") // harakat + tatweel
    .replace(/[̀-ͯ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/گ/g, "ك")
    .replace(/^ال(?=\S{3,})/g, "") // leading definite article
    .replace(/\s+ال(?=\S{3,})/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function similarity(a: string, b: string): number {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  return 1 - levenshtein(x, y) / Math.max(x.length, y.length);
}

export type NamedItem = { id: string; name_ar: string | null; name_en: string | null };

/** Returns the best matching existing item when similarity ≥ threshold in either language. */
export function findDuplicate<T extends NamedItem>(
  candidate: { name_ar?: string | null; name_en?: string | null },
  existing: T[],
  threshold = 0.86,
): T | null {
  let best: { item: T; score: number } | null = null;
  for (const item of existing) {
    const scores = [
      candidate.name_ar && item.name_ar ? similarity(candidate.name_ar, item.name_ar) : 0,
      candidate.name_en && item.name_en ? similarity(candidate.name_en, item.name_en) : 0,
    ];
    const score = Math.max(...scores);
    if (score >= threshold && (!best || score > best.score)) best = { item, score };
  }
  return best?.item ?? null;
}
