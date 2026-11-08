import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseSecretKey } from "@/lib/supabase/keys";

/**
 * Fixed-window rate limiter backed by Postgres (works across serverless instances).
 * Keys never contain raw IPs: they are hashed with a daily-rotating salt.
 */
export async function rateLimit(key: string, windowSeconds: number, max: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("rate_limit_hit", {
    p_key: key,
    p_window_seconds: windowSeconds,
    p_max: max,
  });
  if (error) {
    // Fail open for availability, but log: a broken limiter must be noticed.
    console.error("[rate-limit] check failed", error.message);
    return true;
  }
  return data === true;
}

export function clientFingerprint(headers: Headers): string {
  const ip =
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const salt = supabaseSecretKey()?.slice(-16) ?? "tastly";
  return createHash("sha256").update(`${salt}:${day}:${ip}`).digest("hex").slice(0, 32);
}
