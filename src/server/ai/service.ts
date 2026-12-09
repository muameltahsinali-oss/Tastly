import "server-only";
import { isAiConfigured, serverEnv } from "@/lib/env";
import { planLimits } from "@/lib/plans";
import type { PlanTier } from "@/lib/supabase/database.types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { rateLimit } from "@/server/rate-limit";
import { AppError } from "@/server/result";
import { geminiProvider } from "./gemini";
import { AiProviderError, type AiJsonRequest, type AiProvider } from "./provider";

/**
 * Central AI gateway. Every AI call in the app goes through `runAi`, which enforces:
 * configuration, per-minute rate limits, per-plan daily quotas, timeouts, bounded
 * retries with backoff, and usage logging (tokens, latency — never prompt content).
 */

let provider: AiProvider = geminiProvider;

/** Test seam: integration tests may inject a provider. Never used in app code. */
export function __setAiProviderForTests(p: AiProvider) {
  provider = p;
}

export type AiContext = {
  feature: string;
  userId: string;
  restaurantId: string | null;
  plan: PlanTier;
};

export async function aiUsageToday(userId: string): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { count } = await supabaseAdmin()
    .from("ai_usage")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since.toISOString());
  return count ?? 0;
}

export async function runAi(ctx: AiContext, req: AiJsonRequest): Promise<{ data: unknown; model: string }> {
  if (!isAiConfigured()) throw new AppError("aiNotConfigured", 503);

  if (!(await rateLimit(`ai:${ctx.userId}`, 60, 12))) throw new AppError("rateLimited", 429);
  if ((await aiUsageToday(ctx.userId)) >= planLimits(ctx.plan).aiRequestsPerDay) throw new AppError("aiQuota", 429);

  const timeoutMs = serverEnv().AI_TIMEOUT_MS;
  const started = Date.now();
  let lastError: AiProviderError | null = null;

  // The first two attempts use the requested model; if it keeps failing with retryable errors
  // (e.g. 503 overloaded), the third falls back to the fast model, which also handles images.
  const plan: AiJsonRequest[] = req.model === "default" ? [req, req, { ...req, model: "fast" }] : [req, req, req];
  for (let attempt = 0; attempt < plan.length; attempt++) {
    const remaining = timeoutMs - (Date.now() - started);
    if (remaining < 2_000) break;
    try {
      const res = await provider.generateJson(plan[attempt], AbortSignal.timeout(remaining));
      await logUsage(ctx, res.model, res.usage, Date.now() - started, true, null);
      return { data: res.data, model: res.model };
    } catch (e) {
      lastError = e instanceof AiProviderError ? e : new AiProviderError("upstream", "unknown", true);
      if (!lastError.retryable) break;
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt + Math.random() * 200));
    }
  }

  await logUsage(ctx, "n/a", { input: 0, output: 0 }, Date.now() - started, false, lastError?.kind ?? "unknown");
  console.error(`[ai] ${ctx.feature} failed: ${lastError?.kind} ${lastError?.message ?? ""}`);
  if (lastError?.kind === "not_configured") throw new AppError("aiNotConfigured", 503);
  if (lastError?.kind === "rate_limited") throw new AppError("rateLimited", 429);
  throw new AppError("aiFailed", 502);
}

async function logUsage(
  ctx: AiContext,
  model: string,
  usage: { input: number; output: number },
  latency: number,
  success: boolean,
  errorCode: string | null,
) {
  const { error } = await supabaseAdmin().from("ai_usage").insert({
    restaurant_id: ctx.restaurantId,
    user_id: ctx.userId,
    feature: ctx.feature,
    model,
    input_tokens: usage.input,
    output_tokens: usage.output,
    latency_ms: latency,
    success,
    error_code: errorCode,
  });
  if (error) console.error("[ai] usage log failed", error.message);
}
