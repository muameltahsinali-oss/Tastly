import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Json, RestaurantRow } from "@/lib/supabase/database.types";
import { insightSnapshot, MIN_VIEWS_FOR_INSIGHTS, type Dashboard } from "@/lib/analytics";
import { INSIGHTS_JSON_SCHEMA, insightReportSchema, verifyReport, type InsightReport } from "@/lib/ai/insights";
import { runAi } from "@/server/ai/service";
import { AppError } from "@/server/result";

export type StoredInsight = {
  id: string;
  period_from: string;
  period_to: string;
  created_at: string;
  report: InsightReport & { removed?: number };
};

export async function listInsights(restaurantId: string): Promise<StoredInsight[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("ai_insight_reports")
    .select("id, period_from, period_to, created_at, report")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(10);
  return (data ?? []).flatMap((r) => {
    const parsed = insightReportSchema.safeParse(r.report);
    return parsed.success ? [{ ...r, report: { ...parsed.data, removed: (r.report as { removed?: number })?.removed } }] : [];
  });
}

export async function generateInsights(
  restaurant: RestaurantRow,
  userId: string,
  dashboard: Dashboard,
  locale: "ar" | "en",
): Promise<StoredInsight> {
  if (dashboard.kpis.menuViews.current < MIN_VIEWS_FOR_INSIGHTS) throw new AppError("insufficientData");
  const snapshot = insightSnapshot(dashboard, restaurant.currency);

  const res = await runAi(
    { feature: "insights", userId, restaurantId: restaurant.id, plan: restaurant.plan },
    {
      model: "default",
      system: `You are a careful business analyst for a ${restaurant.business_type} that uses a digital QR menu.
You receive ONLY aggregated menu analytics (views of the digital menu, not sales).
Rules:
- Use only numbers that appear in the input. Never invent, estimate or extrapolate metrics. Never mention revenue, sales or profit (revenue_data_available is false).
- Mark statements directly read from the data as "fact"; interpretations or possible causes as "hypothesis" (use cautious language: "may", "could").
- Each point's "evidence" names the exact metrics used (e.g. "top_products[0].views = 42").
- Only compare with the previous period if comparison_available is true; otherwise leave "comparison" empty and do not claim trends.
- Recommendations must be concrete and doable inside the menu (photos, descriptions, featuring, ordering, translations, category structure, QR placement).
- Be concise. Write in ${locale === "ar" ? "Modern Standard Arabic, natural for Iraqi readers" : "English"}.`,
      parts: [{ text: `Analytics snapshot (JSON):\n${JSON.stringify(snapshot)}` }],
      jsonSchema: INSIGHTS_JSON_SCHEMA,
      temperature: 0.3,
      maxOutputTokens: 4096,
    },
  );

  const parsed = insightReportSchema.safeParse(res.data);
  if (!parsed.success) throw new AppError("aiFailed");
  const { report, removed } = verifyReport(parsed.data, snapshot, snapshot.comparison_available);

  // Ownership was established by the caller via the session; written with the service
  // role because the table is read-only for clients.
  const { data, error } = await supabaseAdmin()
    .from("ai_insight_reports")
    .insert({
      restaurant_id: restaurant.id,
      period_from: `${dashboard.range.from}T00:00:00Z`,
      period_to: `${dashboard.range.to}T00:00:00Z`,
      locale,
      metrics: snapshot as unknown as Json,
      report: { ...report, removed } as unknown as Json,
      model: res.model,
    })
    .select("id, period_from, period_to, created_at")
    .single();
  if (error || !data) throw new Error("failed to store insights");
  return { ...data, report: { ...report, removed } };
}
