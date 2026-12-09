import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { publicSiteUrl } from "@/lib/site";

/**
 * True when a code-exchange session came from a password-recovery link. Supabase marks
 * these with amr "recovery" (PKCE) or "otp" (email link); "otp" alone also covers magic
 * links, so it only counts if the account requested a reset within the last hour.
 */
function isRecoverySession(accessToken: string | undefined, recoverySentAt: string | null | undefined): boolean {
  try {
    const payload = JSON.parse(Buffer.from(accessToken!.split(".")[1], "base64url").toString("utf8")) as {
      amr?: { method?: string }[];
    };
    const methods = payload.amr?.map((a) => a.method) ?? [];
    if (methods.includes("recovery")) return true;
    const recent = recoverySentAt ? Date.now() - Date.parse(recoverySentAt) < 60 * 60_000 : false;
    return methods.includes("otp") && recent;
  } catch {
    return false;
  }
}

/**
 * Handles email confirmation, password recovery and OAuth callbacks.
 * Supports both the token_hash flow (recommended email templates) and the PKCE `code` flow.
 * Recovery links always land on the "choose a new password" page, whatever `next` says,
 * so a reset link can never drop the user on the home page or dashboard.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  // Behind a proxy (Railway) request.url is the internal address; always redirect to the public site.
  const origin = publicSiteUrl();
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/ar/dashboard";
  let next = /^\/(ar|en)\/[a-zA-Z0-9/_-]*$/.test(rawNext) ? rawNext : "/ar/dashboard";
  const locale = next.slice(1, 3);

  // No code or token_hash: the session (if any) is in the URL hash, which only the browser
  // sees. Send it to a page where AuthLinkHandler can finish it (the hash survives redirects).
  if (!code && !(tokenHash && type)) {
    return NextResponse.redirect(new URL(`/${locale}/login`, origin));
  }

  const supabase = await createSupabaseServerClient();
  let ok = false;
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
    if (ok && type === "recovery") next = `/${locale}/reset-password`;
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
    if (ok && isRecoverySession(data.session?.access_token, data.user?.recovery_sent_at)) next = `/${locale}/reset-password`;
  }

  if (!ok) {
    return NextResponse.redirect(new URL(`/${locale}/login?error=link_invalid`, origin));
  }
  return NextResponse.redirect(new URL(next, origin));
}
