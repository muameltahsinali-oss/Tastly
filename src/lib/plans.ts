import type { PlanTier } from "@/lib/supabase/database.types";

/**
 * Plan limits. Payments are not integrated yet (decision 2026-11-08): plans are assigned
 * by an operator (service role) and enforced server-side.
 */
export const PLAN_LIMITS: Record<PlanTier, { products: number; aiRequestsPerDay: number; analyticsDays: number }> = {
  free: { products: 60, aiRequestsPerDay: 30, analyticsDays: 30 },
  pro: { products: 500, aiRequestsPerDay: 300, analyticsDays: 365 },
  business: { products: 5000, aiRequestsPerDay: 2000, analyticsDays: 730 },
};

export function planLimits(plan: PlanTier) {
  return PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
}
