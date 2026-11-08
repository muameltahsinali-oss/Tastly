import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/env";
import type { Database } from "./database.types";

let adminClient: SupabaseClient<Database> | null = null;

/**
 * Service-role client. BYPASSES Row-Level Security.
 * Only use for: public menu reads (explicit column allow-lists), analytics ingestion,
 * rate limiting, and AI usage logging. Never pass user-controlled tenant ids into it
 * without first resolving ownership through the session client.
 */
export function supabaseAdmin(): SupabaseClient<Database> {
  if (adminClient) return adminClient;
  adminClient = createClient<Database>(
    publicEnv().NEXT_PUBLIC_SUPABASE_URL,
    serverEnv().SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return adminClient;
}
