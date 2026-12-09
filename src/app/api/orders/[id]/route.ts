import { NextResponse, type NextRequest } from "next/server";
import { getPublicOrder } from "@/server/orders/service";

/** Guest-facing order status (polled by the customer's phone). Requires the order token. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/orders/[id]">) {
  const { id } = await ctx.params;
  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f-]{36}$/.test(token)) return NextResponse.json({ error: "notFound" }, { status: 404 });
  const order = await getPublicOrder(id, token);
  if (!order) return NextResponse.json({ error: "notFound" }, { status: 404 });
  return NextResponse.json(order, { headers: { "Cache-Control": "no-store" } });
}
