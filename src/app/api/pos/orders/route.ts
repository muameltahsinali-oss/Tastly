import { NextResponse, type NextRequest } from "next/server";
import { getPosContext } from "@/server/pos/auth";
import { listPosOrders } from "@/server/orders/service";
import { serverEnv } from "@/lib/env";
import { startOfLocalDay, localDate } from "@/lib/analytics";

/** Cashier board feed (polled). Authorized by owner session or signed cashier session. */
export async function GET(request: NextRequest) {
  const restaurantId = request.nextUrl.searchParams.get("restaurant") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(restaurantId)) return NextResponse.json({ error: "validation" }, { status: 400 });
  const ctx = await getPosContext({ id: restaurantId });
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tz = serverEnv().ANALYTICS_TIMEZONE;
  const since = startOfLocalDay(localDate(new Date(), tz), tz).toISOString();
  const orders = await listPosOrders(ctx.restaurant.id, since);
  return NextResponse.json({ orders, serverTime: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
