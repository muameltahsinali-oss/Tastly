import { formatPrice } from "@/lib/money";
import { pick } from "@/lib/utils";
import type { PublicProduct } from "./types";

/** WhatsApp order handoff: pure helpers (unit tested). No payment, no stored orders. */

export type CartLine = {
  key: string;
  product: PublicProduct;
  variantId: string | null;
  addonIds: string[];
  qty: number;
};

export function lineKey(productId: string, variantId: string | null, addonIds: string[]) {
  return `${productId}|${variantId ?? ""}|${[...addonIds].sort().join(",")}`;
}

export function unitPrice(line: Pick<CartLine, "product" | "variantId" | "addonIds">): number {
  const variant = line.variantId ? line.product.variants.find((v) => v.id === line.variantId) : null;
  const base = variant ? variant.price : line.product.price;
  const addons = line.product.addons
    .filter((a) => line.addonIds.includes(a.id))
    .reduce((sum, a) => sum + a.price, 0);
  return base + addons;
}

export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + unitPrice(l) * l.qty, 0);
}

export function buildOrderMessage(params: {
  lines: CartLine[];
  locale: "ar" | "en";
  currency: string;
  header: string;
  totalLabel: string;
  noteLabel: string;
  note?: string;
}): string {
  const { lines, locale, currency } = params;
  const rows = lines.map((l) => {
    const name = pick(locale, l.product.name_ar, l.product.name_en);
    const variant = l.variantId ? l.product.variants.find((v) => v.id === l.variantId) : null;
    const addons = l.product.addons.filter((a) => l.addonIds.includes(a.id));
    const details = [variant ? pick(locale, variant.name_ar, variant.name_en) : null, ...addons.map((a) => `+ ${pick(locale, a.name_ar, a.name_en)}`)]
      .filter(Boolean)
      .join("، ");
    const price = formatPrice(unitPrice(l) * l.qty, currency, locale);
    return `• ${l.qty} × ${name}${details ? ` (${details})` : ""} — ${price}`;
  });
  const parts = [params.header, "", ...rows, "", `${params.totalLabel}: ${formatPrice(cartTotal(lines), currency, locale)}`];
  const note = params.note?.trim();
  if (note) parts.push("", `${params.noteLabel}: ${note.slice(0, 500)}`);
  return parts.join("\n");
}

export function whatsappLink(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;
}
