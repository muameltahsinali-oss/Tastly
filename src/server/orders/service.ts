import "server-only";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import type { Json, OrderItemRow, OrderRow, OrderSource, OrderStatus, PaymentMethod } from "@/lib/supabase/database.types";
import { AppError } from "@/server/result";

/**
 * Order operations. Callers MUST authorize first (owner session, cashier session, or
 * the public QR endpoint for published restaurants with ordering enabled). Prices,
 * costs and stock are computed inside the database functions.
 */

export const orderItemsSchema = z
  .array(
    z.object({
      product_id: z.string().uuid(),
      variant_id: z.string().uuid().nullable().optional(),
      addon_ids: z.array(z.string().uuid()).max(20).default([]),
      quantity: z.number().int().min(1).max(99),
    }),
  )
  .min(1)
  .max(50);

export type OrderItemInput = z.infer<typeof orderItemsSchema>[number];

const DB_ERRORS: Record<string, string> = {
  product_unavailable: "productUnavailable",
  product_not_found: "productUnavailable",
  invalid_option: "productUnavailable",
  order_not_payable: "orderClosed",
  order_closed: "orderClosed",
  order_not_found: "notFound",
  invalid_discount: "invalidDiscount",
  invalid_quantity: "validation",
  invalid_items: "validation",
  ingredient_not_found: "notFound",
  invalid_purchase: "validation",
  invalid_adjustment: "validation",
};

export function mapDbError(error: { message?: string } | null): AppError {
  const key = Object.keys(DB_ERRORS).find((k) => error?.message?.includes(k));
  if (key) return new AppError(DB_ERRORS[key]);
  console.error("[orders] db error", error?.message);
  return new AppError("unknownError", 500);
}

export async function placeOrder(params: {
  restaurantId: string;
  source: OrderSource;
  items: OrderItemInput[];
  table: string | null;
  note: string | null;
  staffId: string | null;
}): Promise<{ id: string; number: number; token: string; total: number; currency: string }> {
  const items = orderItemsSchema.parse(params.items);
  const { data, error } = await supabaseAdmin().rpc("place_order", {
    p_restaurant_id: params.restaurantId,
    p_source: params.source,
    p_items: items as unknown as Json,
    p_table: params.table?.slice(0, 20) ?? null,
    p_note: params.note?.slice(0, 500) ?? null,
    p_staff_id: params.staffId,
    p_tz: serverEnv().ANALYTICS_TIMEZONE,
  });
  if (error) throw mapDbError(error);
  return data as { id: string; number: number; token: string; total: number; currency: string };
}

export async function payOrder(restaurantId: string, orderId: string, method: PaymentMethod, discount: number) {
  const { error } = await supabaseAdmin().rpc("pay_order", {
    p_restaurant_id: restaurantId,
    p_order_id: orderId,
    p_method: method,
    p_discount: discount,
  });
  if (error) throw mapDbError(error);
}

export async function setOrderStatus(restaurantId: string, orderId: string, status: Exclude<OrderStatus, "cancelled">) {
  const { error } = await supabaseAdmin().rpc("set_order_status", { p_restaurant_id: restaurantId, p_order_id: orderId, p_status: status });
  if (error) throw mapDbError(error);
}

export async function cancelOrder(restaurantId: string, orderId: string, reason: string | null) {
  const { error } = await supabaseAdmin().rpc("cancel_order", { p_restaurant_id: restaurantId, p_order_id: orderId, p_reason: reason });
  if (error) throw mapDbError(error);
}

export type OrderWithItems = OrderRow & { items: OrderItemRow[] };

const ORDER_COLUMNS =
  "id, restaurant_id, number, business_date, source, status, table_label, customer_note, currency, subtotal, discount, total, cost_total, payment_status, payment_method, paid_at, completed_at, cancelled_at, cancel_reason, created_by_staff, created_at, updated_at";

function normalize(o: Record<string, unknown>): OrderWithItems {
  const num = (v: unknown) => Number(v ?? 0);
  const items = ((o.order_items as Record<string, unknown>[]) ?? []).map((i) => ({
    ...(i as unknown as OrderItemRow),
    unit_price: num(i.unit_price),
    line_total: num(i.line_total),
    unit_cost: num(i.unit_cost),
  }));
  const { order_items: _ignored, ...rest } = o;
  void _ignored;
  return {
    ...(rest as unknown as OrderRow),
    subtotal: num(o.subtotal),
    discount: num(o.discount),
    total: num(o.total),
    cost_total: num(o.cost_total),
    public_token: "",
    items,
  };
}

/** Orders for the cashier board: everything not closed, plus today's closed ones. */
export async function listPosOrders(restaurantId: string, since: string): Promise<OrderWithItems[]> {
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select(`${ORDER_COLUMNS}, order_items(id, order_id, restaurant_id, product_id, name_ar, name_en, options, unit_price, quantity, line_total, unit_cost, created_at)`)
    .eq("restaurant_id", restaurantId)
    .or(`status.in.(new,preparing,ready),created_at.gte.${since},paid_at.gte.${since}`)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw mapDbError(error);
  return (data ?? []).map((o) => normalize(o as unknown as Record<string, unknown>));
}

/** Public order status for the guest who placed it (token-checked). */
export async function getPublicOrder(orderId: string, token: string) {
  const { data } = await supabaseAdmin()
    .from("orders")
    .select(`${ORDER_COLUMNS}, public_token, order_items(id, order_id, restaurant_id, product_id, name_ar, name_en, options, unit_price, quantity, line_total, unit_cost, created_at)`)
    .eq("id", orderId)
    .maybeSingle();
  if (!data || (data as { public_token: string }).public_token !== token) return null;
  const o = normalize(data as unknown as Record<string, unknown>);
  // Never expose internal cost to guests.
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    payment_status: o.payment_status,
    table_label: o.table_label,
    currency: o.currency,
    total: o.total,
    created_at: o.created_at,
    items: o.items.map((i) => ({ name_ar: i.name_ar, name_en: i.name_en, quantity: i.quantity, line_total: i.line_total, options: i.options })),
  };
}
