"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabasePublicKey, supabaseUrl } from "@/lib/supabase/keys";
import { isLocale, type Locale } from "@/i18n/config";
import { publicSiteUrl } from "@/lib/site";
import { fail, ok, type ActionResult } from "@/server/result";
import { fieldErrors } from "@/lib/validation";

const emailSchema = z.string().trim().toLowerCase().email("invalid_email").max(254);
const passwordSchema = z.string().min(8, "weakPassword").max(72, "weakPassword");

const signUpSchema = z.object({
  name: z.string().trim().min(1, "required").max(80),
  email: emailSchema,
  password: passwordSchema,
});
const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "required").max(72) });

/** Only allow same-site relative redirects to prevent open redirects. */
function safeNext(next: unknown, locale: Locale, fallback: string): string {
  if (typeof next === "string" && /^\/(ar|en)\/[a-zA-Z0-9/_?=&-]*$/.test(next) && !next.startsWith("//")) {
    return next;
  }
  return `/${locale}${fallback}`;
}

/** Returns null when Supabase is not configured so actions fail gracefully instead of crashing. */
async function client() {
  try {
    return await createSupabaseServerClient();
  } catch (e) {
    console.error("[auth] Supabase not configured", e instanceof Error ? e.message : e);
    return null;
  }
}

function localeOf(v: unknown): Locale {
  return isLocale(v) ? v : "ar";
}

export async function signUpAction(input: {
  name: string;
  email: string;
  password: string;
  locale: string;
}): Promise<ActionResult<{ needsConfirmation: boolean; email: string }>> {
  const locale = localeOf(input.locale);
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("notConfigured");
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name, locale },
      emailRedirectTo: `${publicSiteUrl()}/auth/confirm?next=${encodeURIComponent(`/${locale}/onboarding`)}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists" || /already registered/i.test(error.message)) return fail("emailTaken");
    if (error.code === "weak_password") return fail("weakPassword");
    if (error.code === "over_email_send_rate_limit") {
      console.error("[auth] signUp blocked: Supabase email send limit reached (configure custom SMTP)");
      return fail("emailRateLimited");
    }
    if (error.status === 429) {
      console.error("[auth] signUp rate limited:", error.code);
      return fail("rateLimited");
    }
    console.error("[auth] signUp failed", error.code);
    return fail("unknownError");
  }
  // When email confirmation is disabled Supabase returns a session immediately.
  // When the email already exists and confirmation is on, identities is empty.
  if (data.user && data.user.identities && data.user.identities.length === 0) return fail("emailTaken");
  return ok({ needsConfirmation: !data.session, email: parsed.data.email });
}

export async function signInAction(input: {
  email: string;
  password: string;
  locale: string;
  next?: string;
}): Promise<ActionResult<never>> {
  const locale = localeOf(input.locale);
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return fail("validation", fieldErrors(parsed.error));
  const supabase = await client();
  if (!supabase) return fail("notConfigured");
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return fail("emailNotConfirmed");
    if (error.code === "invalid_credentials") return fail("invalidCredentials");
    if (error.status === 429) return fail("rateLimited");
    console.error("[auth] signIn failed", error.code);
    return fail("invalidCredentials");
  }
  // Owners who have not finished setup go straight to onboarding (avoids a second redirect).
  const { data: userData } = await supabase.auth.getUser();
  const { data: restaurant } = userData.user
    ? await supabase.from("restaurants").select("onboarding_completed_at").eq("owner_id", userData.user.id).maybeSingle()
    : { data: null };
  if (!restaurant?.onboarding_completed_at) redirect(`/${locale}/onboarding`);
  redirect(safeNext(input.next, locale, "/dashboard"));
}

export async function signOutAction(locale: string): Promise<void> {
  const supabase = await client();
  await supabase?.auth.signOut();
  redirect(`/${localeOf(locale)}/login`);
}

export async function requestPasswordResetAction(input: {
  email: string;
  locale: string;
}): Promise<ActionResult<{ email: string }>> {
  const locale = localeOf(input.locale);
  const parsed = emailSchema.safeParse(input.email);
  if (!parsed.success) return fail("validation", { email: "invalid_email" });
  const url = supabaseUrl();
  const key = supabasePublicKey();
  if (!url || !key) return fail("notConfigured");
  // Implicit flow (not PKCE): the email link then works on ANY device or browser,
  // e.g. requested on a laptop and opened from Gmail on a phone. PKCE would require
  // the code verifier cookie of the browser that asked for the reset. The session
  // arrives in the URL hash on /reset-password and AuthLinkHandler completes it.
  const resetClient = createPlainClient(url, key, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await resetClient.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${publicSiteUrl()}/${locale}/reset-password`,
  });
  if (error?.code === "over_email_send_rate_limit") return fail("emailRateLimited");
  if (error && error.status === 429) return fail("rateLimited");
  if (error) console.error("[auth] reset failed", error.code);
  // Always report success to avoid account enumeration.
  return ok({ email: parsed.data });
}

export async function updatePasswordAction(input: { password: string }): Promise<ActionResult<null>> {
  const parsed = passwordSchema.safeParse(input.password);
  if (!parsed.success) return fail("validation", { password: "weakPassword" });
  const supabase = await client();
  if (!supabase) return fail("notConfigured");
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return fail("linkInvalid");
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password" || error.code === "weak_password") return fail("weakPassword");
    console.error("[auth] update password failed", error.code);
    return fail("unknownError");
  }
  return ok(null);
}

export async function updateProfileNameAction(input: { name: string }): Promise<ActionResult<null>> {
  const parsed = z.string().trim().min(1).max(80).safeParse(input.name);
  if (!parsed.success) return fail("validation", { name: "required" });
  const supabase = await client();
  if (!supabase) return fail("notConfigured");
  const { error } = await supabase.auth.updateUser({ data: { full_name: parsed.data } });
  if (error) return fail("unknownError");
  return ok(null);
}

export async function googleSignInAction(input: { locale: string; next?: string }): Promise<ActionResult<{ url: string }>> {
  if (process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "true") return fail("forbidden");
  const locale = localeOf(input.locale);
  const supabase = await client();
  if (!supabase) return fail("notConfigured");
  const origin = (await headers()).get("origin") ?? publicSiteUrl();
  const next = safeNext(input.next, locale, "/dashboard");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) return fail("unknownError");
  return ok({ url: data.url });
}
