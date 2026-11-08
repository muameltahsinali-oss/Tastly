import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { eventBatchSchema, sanitizeEvents } from "@/server/analytics/ingest";
import { clientFingerprint, rateLimit } from "@/server/rate-limit";

const MAX_BODY = 16 * 1024;

/** Public analytics ingestion (sendBeacon target). No cookies, no PII. */
export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return new NextResponse(null, { status: 413 });

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return new NextResponse(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const parsed = eventBatchSchema.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const batch = parsed.data;

  const fp = clientFingerprint(request.headers);
  const [ipOk, visitorOk] = await Promise.all([
    rateLimit(`ev:ip:${fp}`, 60, 300),
    rateLimit(`ev:v:${batch.visitor_id}`, 60, 120),
  ]);
  if (!ipOk || !visitorOk) return new NextResponse(null, { status: 429 });

  const admin = supabaseAdmin();
  const { data: restaurant } = await admin
    .from("restaurants")
    .select("id, is_published")
    .eq("id", batch.restaurant_id)
    .maybeSingle();
  if (!restaurant || !restaurant.is_published) return new NextResponse(null, { status: 204 });

  const productIds = Array.from(new Set(batch.events.map((e) => e.product_id).filter(Boolean))) as string[];
  const categoryIds = Array.from(new Set(batch.events.map((e) => e.category_id).filter(Boolean))) as string[];
  const [prods, cats] = await Promise.all([
    productIds.length
      ? admin.from("products").select("id").eq("restaurant_id", restaurant.id).in("id", productIds)
      : Promise.resolve({ data: [] as { id: string }[] }),
    categoryIds.length
      ? admin.from("categories").select("id").eq("restaurant_id", restaurant.id).in("id", categoryIds)
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);
  const rows = sanitizeEvents(batch, {
    productIds: new Set((prods.data ?? []).map((p) => p.id)),
    categoryIds: new Set((cats.data ?? []).map((c) => c.id)),
  });
  if (rows.length) {
    const { error } = await admin.from("analytics_events").insert(rows);
    if (error) {
      console.error("[events] insert failed", error.message);
      return new NextResponse(null, { status: 500 });
    }
  }
  return new NextResponse(null, { status: 204 });
}
