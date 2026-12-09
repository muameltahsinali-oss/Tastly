import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { clientFingerprint, rateLimit } from "@/server/rate-limit";
import { orderItemsSchema, placeOrder } from "@/server/orders/service";
import { AppError } from "@/server/result";

const bodySchema = z.object({
  restaurant_id: z.string().uuid(),
  items: orderItemsSchema,
  table: z.string().trim().max(20).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  visitor_id: z.string().uuid().optional(),
  session_id: z.string().uuid().optional(),
});

/**
 * Guest order from the public QR menu → cashier screen. Only for published restaurants
 * with cashier ordering turned on. Prices are recomputed in the database.
 */
export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length") ?? 0) > 32 * 1024) return json({ error: "validation" }, 413);
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return json({ error: "validation" }, 400);
  }
  const fp = clientFingerprint(request.headers);
  if (!(await rateLimit(`order:ip:${fp}`, 600, 10))) return json({ error: "rateLimited" }, 429);

  const admin = supabaseAdmin();
  const { data: r } = await admin
    .from("restaurants")
    .select("id, is_published, cashier_ordering")
    .eq("id", body.restaurant_id)
    .maybeSingle();
  if (!r || !r.is_published || !r.cashier_ordering) return json({ error: "orderingDisabled" }, 403);

  try {
    const placed = await placeOrder({
      restaurantId: r.id,
      source: "qr",
      items: body.items,
      table: body.table ?? null,
      note: body.note ?? null,
      staffId: null,
    });
    if (body.visitor_id && body.session_id) {
      await admin.from("analytics_events").insert({
        restaurant_id: r.id,
        type: "order_placed",
        visitor_id: body.visitor_id,
        session_id: body.session_id,
        source: "direct",
      });
    }
    return json({ id: placed.id, number: placed.number, token: placed.token, total: placed.total, currency: placed.currency });
  } catch (e) {
    if (e instanceof AppError) return json({ error: e.code }, e.status === 500 ? 500 : 409);
    console.error("[api/orders] unexpected", e instanceof Error ? e.message : e);
    return json({ error: "unknownError" }, 500);
  }
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
