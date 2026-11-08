import { parsePrice } from "./money";

/** CSV import/export mapping (pure; papaparse handles quoting). */

export const CSV_COLUMNS = [
  "category_ar",
  "category_en",
  "name_ar",
  "name_en",
  "description_ar",
  "description_en",
  "price",
  "available",
  "featured",
  "tags",
] as const;

type Row = Partial<Record<(typeof CSV_COLUMNS)[number], string>>;

export function productsToRows(
  products: {
    category_id: string | null;
    name_ar: string | null;
    name_en: string | null;
    description_ar: string | null;
    description_en: string | null;
    price: number;
    is_available: boolean;
    is_featured: boolean;
    tags: string[];
  }[],
  categories: { id: string; name_ar: string | null; name_en: string | null }[],
): Row[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return products.map((p) => {
    const c = p.category_id ? byId.get(p.category_id) : undefined;
    return {
      category_ar: c?.name_ar ?? "",
      category_en: c?.name_en ?? "",
      name_ar: p.name_ar ?? "",
      name_en: p.name_en ?? "",
      description_ar: p.description_ar ?? "",
      description_en: p.description_en ?? "",
      price: String(p.price),
      available: p.is_available ? "yes" : "no",
      featured: p.is_featured ? "yes" : "no",
      tags: p.tags.join("|"),
    };
  });
}

/** Neutralizes spreadsheet formula injection for exported cells. */
export function sanitizeCell(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

const truthy = (v: string | undefined, fallback: boolean) => {
  if (v === undefined || v.trim() === "") return fallback;
  return /^(1|y|yes|true|نعم|متوفر)$/i.test(v.trim());
};

export type CsvImportResult = {
  payload: {
    new_categories: { key: string; name_ar: string | null; name_en: string | null }[];
    items: {
      name_ar: string | null;
      name_en: string | null;
      description_ar: string | null;
      description_en: string | null;
      price: number;
      category_id: string | null;
      category_key: string | null;
      is_available: boolean;
      is_featured: boolean;
      tags: string[];
    }[];
  };
  errors: { row: number; reason: "name" | "price" }[];
};

export function rowsToImport(
  rows: Row[],
  existing: { id: string; name_ar: string | null; name_en: string | null }[],
  currency: string,
): CsvImportResult {
  const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
  const newCats = new Map<string, { key: string; name_ar: string | null; name_en: string | null }>();
  const errors: CsvImportResult["errors"] = [];
  const items: CsvImportResult["payload"]["items"] = [];

  rows.forEach((r, i) => {
    const clean = (v?: string) => {
      const t = (v ?? "").trim().replace(/^'(?=[=+\-@])/, "");
      return t === "" ? null : t;
    };
    const name_ar = clean(r.name_ar);
    const name_en = clean(r.name_en);
    if (!name_ar && !name_en) return void errors.push({ row: i + 2, reason: "name" });
    const price = parsePrice(r.price ?? "", currency);
    if (price === null) return void errors.push({ row: i + 2, reason: "price" });

    const catAr = clean(r.category_ar);
    const catEn = clean(r.category_en);
    let category_id: string | null = null;
    let category_key: string | null = null;
    if (catAr || catEn) {
      const match = existing.find((c) => (catAr && norm(c.name_ar) === norm(catAr)) || (catEn && norm(c.name_en) === norm(catEn)));
      if (match) category_id = match.id;
      else {
        const k = `${norm(catAr)}|${norm(catEn)}`;
        if (!newCats.has(k)) newCats.set(k, { key: `c${newCats.size + 1}`, name_ar: catAr, name_en: catEn });
        category_key = newCats.get(k)!.key;
      }
    }
    items.push({
      name_ar: name_ar?.slice(0, 120) ?? null,
      name_en: name_en?.slice(0, 120) ?? null,
      description_ar: clean(r.description_ar)?.slice(0, 1000) ?? null,
      description_en: clean(r.description_en)?.slice(0, 1000) ?? null,
      price,
      category_id,
      category_key,
      is_available: truthy(r.available, true),
      is_featured: truthy(r.featured, false),
      tags: (r.tags ?? "")
        .split(/[|,،]/)
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t && t.length <= 30)
        .slice(0, 12),
    });
  });

  return { payload: { new_categories: Array.from(newCats.values()), items }, errors };
}
