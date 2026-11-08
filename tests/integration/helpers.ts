import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Integration tests run against a REAL Supabase project (never production data):
 * set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY
 * in .env.test (or .env.local). Without them the suites are skipped and reported as such.
 */
export const hasSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY,
);

export function admin(): SupabaseClient<Database> {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function anon(): SupabaseClient<Database> {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const run = Math.random().toString(36).slice(2, 8);

/** Creates a confirmed test user and returns a client signed in as that user. */
export async function testUser(label: string) {
  const email = `tastly-test-${label}-${run}@example.com`;
  const password = `T3st!${run}${label}pw`;
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: label } });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  const client = anon();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, password, client };
}

export async function deleteUser(id: string) {
  await admin().auth.admin.deleteUser(id);
}

export async function createRestaurant(client: SupabaseClient<Database>, ownerId: string, label: string) {
  const { data, error } = await client
    .from("restaurants")
    .insert({ owner_id: ownerId, slug: `test-${label}-${run}`, name_en: `Test ${label}`, onboarding_completed_at: new Date().toISOString(), is_published: true })
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("insert restaurant failed");
  return data;
}
