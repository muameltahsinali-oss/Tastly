/**
 * Supabase key resolution. Supports both the current key names
 * (publishable `sb_publishable_…` / secret `sb_secret_…`) and the legacy
 * anon / service_role names. Literal `process.env.NEXT_PUBLIC_*` references are
 * required so Next.js can inline them into client bundles.
 */
export function supabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || undefined;
}

export function supabasePublicKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined;
}

/** Server only. Never import from client components. */
export function supabaseSecretKey(): string | undefined {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || undefined;
}
