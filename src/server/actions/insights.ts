"use server";

import { z } from "zod";
import { assertRestaurant } from "@/server/auth";
import { action, type ActionResult } from "@/server/result";
import { getDashboard } from "@/server/analytics/report";
import { generateInsights, type StoredInsight } from "@/server/analytics/insights";

const input = z.object({
  range: z.enum(["today", "d7", "d30", "custom"]).default("d7"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  locale: z.enum(["ar", "en"]),
});

export async function generateInsightsAction(raw: z.input<typeof input>): Promise<ActionResult<StoredInsight>> {
  return action(async () => {
    const { user, restaurant } = await assertRestaurant();
    const p = input.parse(raw);
    const dashboard = await getDashboard(restaurant, { range: p.range, from: p.from, to: p.to }, p.locale);
    return generateInsights(restaurant, user.id, dashboard, p.locale);
  });
}
