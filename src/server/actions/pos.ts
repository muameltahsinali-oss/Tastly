"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { verifyPin } from "@/lib/pos-crypto";
import { action, AppError, type ActionResult } from "@/server/result";
import { clientFingerprint, rateLimit } from "@/server/rate-limit";
import { getPosContext, issuePosToken, loadPosRestaurant, POS_COOKIE } from "@/server/pos/auth";
import { cancelOrder, orderItemsSchema, payOrder, placeOrder, setOrderStatus } from "@/server/orders/service";

const uuid = z.string().uuid();

async function requirePos(restaurantId: string) {
  const ctx = await getPosContext({ id: uuid.parse(restaurantId) });
  if (!ctx) throw new AppError("unauthorized", 401);
  return ctx;
}

/** Cashier sign-in with PIN. Lockout after 5 wrong PINs; IP rate-limited. */
export async function posLoginAction(input: { slug: string; staffId: string; pin: string }): Promise<ActionResult<null>> {
  return action(async () => {
    const parsed = z.object({ slug: z.string().min(3).max(48), staffId: uuid, pin: z.string().max(8) }).parse(input);
    if (!(await rateLimit(`pos:login:${clientFingerprint(await headers())}`, 300, 25))) throw new AppError("rateLimited", 429);
    const restaurant = await loadPosRestaurant({ slug: parsed.slug });
    if (!restaurant) throw new AppError("notFound", 404);

    const admin = supabaseAdmin();
    const { data: staff } = await admin
      .from("staff")
      .select("id, pin_hash, is_active, failed_attempts, locked_until")
      .eq("id", parsed.staffId)
      .eq("restaurant_id", restaurant.id)
      .maybeSingle();
    if (!staff || !staff.is_active) throw new AppError("invalidPin");
    if (staff.locked_until && Date.parse(staff.locked_until) > Date.now()) throw new AppError("pinLocked");

    if (!verifyPin(parsed.pin, staff.pin_hash)) {
      const failed = staff.failed_attempts + 1;
      await admin
        .from("staff")
        .update({
          failed_attempts: failed >= 5 ? 0 : failed,
          locked_until: failed >= 5 ? new Date(Date.now() + 5 * 60_000).toISOString() : null,
        })
        .eq("id", staff.id);
      throw new AppError(failed >= 5 ? "pinLocked" : "invalidPin");
    }

    await admin.from("staff").update({ failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() }).eq("id", staff.id);
    const { token, maxAge } = issuePosToken(staff.id, restaurant.id);
    (await cookies()).set(POS_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge });
    return null;
  });
}

export async function posLogoutAction(): Promise<ActionResult<null>> {
  return action(async () => {
    (await cookies()).delete(POS_COOKIE);
    return null;
  });
}

export async function posPlaceOrderAction(input: {
  restaurantId: string;
  items: unknown;
  table?: string | null;
  note?: string | null;
  payNow?: { method: "cash" | "card" | "other"; discount: number } | null;
}): Promise<ActionResult<{ id: string; number: number; total: number }>> {
  return action(async () => {
    const ctx = await requirePos(input.restaurantId);
    const items = orderItemsSchema.parse(input.items);
    const placed = await placeOrder({
      restaurantId: ctx.restaurant.id,
      source: "pos",
      items,
      table: z.string().trim().max(20).nullable().optional().parse(input.table) ?? null,
      note: z.string().trim().max(500).nullable().optional().parse(input.note) ?? null,
      staffId: ctx.actor.kind === "staff" ? ctx.actor.staffId : null,
    });
    if (input.payNow) {
      const pay = z.object({ method: z.enum(["cash", "card", "other"]), discount: z.number().min(0) }).parse(input.payNow);
      await payOrder(ctx.restaurant.id, placed.id, pay.method, pay.discount);
    }
    return { id: placed.id, number: placed.number, total: placed.total };
  });
}

export async function posSetStatusAction(input: { restaurantId: string; orderId: string; status: "new" | "preparing" | "ready" | "completed" }): Promise<ActionResult<null>> {
  return action(async () => {
    const ctx = await requirePos(input.restaurantId);
    const status = z.enum(["new", "preparing", "ready", "completed"]).parse(input.status);
    await setOrderStatus(ctx.restaurant.id, uuid.parse(input.orderId), status);
    return null;
  });
}

export async function posPayAction(input: { restaurantId: string; orderId: string; method: "cash" | "card" | "other"; discount: number }): Promise<ActionResult<null>> {
  return action(async () => {
    const ctx = await requirePos(input.restaurantId);
    const p = z.object({ method: z.enum(["cash", "card", "other"]), discount: z.number().min(0).max(1e11) }).parse(input);
    await payOrder(ctx.restaurant.id, uuid.parse(input.orderId), p.method, p.discount);
    return null;
  });
}

export async function posCancelAction(input: { restaurantId: string; orderId: string; reason?: string | null }): Promise<ActionResult<null>> {
  return action(async () => {
    const ctx = await requirePos(input.restaurantId);
    await cancelOrder(ctx.restaurant.id, uuid.parse(input.orderId), z.string().trim().max(200).nullable().optional().parse(input.reason) ?? null);
    return null;
  });
}
