import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Handles email confirmation, password recovery and OAuth callbacks.
 * Supports both the token_hash flow (recommended email templates) and the PKCE `code` flow.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/ar/dashboard";
  const next = /^\/(ar|en)\/[a-zA-Z0-9/_-]*$/.test(rawNext) ? rawNext : "/ar/dashboard";
  const locale = next.slice(1, 3);

  const supabase = await createSupabaseServerClient();
  let ok = false;
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (!ok) {
    return NextResponse.redirect(new URL(`/${locale}/login?error=link_invalid`, origin));
  }
  return NextResponse.redirect(new URL(next, origin));
}
