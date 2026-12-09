"use client";

import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Safety net for email links that Supabase delivers with the session in the URL hash
 * (`#access_token=…&type=recovery`). This happens when the requested redirect isn't on
 * the project's allow-list and Supabase falls back to its Site URL. The hash never reaches
 * the server, so we finish the sign-in here and send the user to the right page:
 * recovery → set a new password; signup / magic link / invite → dashboard.
 */
export function AuthLinkHandler() {
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.length < 2) return;
    const p = new URLSearchParams(hash.slice(1));
    const hasTokens = p.has("access_token") && p.has("refresh_token");
    const hasError = p.has("error_code") || p.has("error_description");
    if (!hasTokens && !hasError) return;

    const locale = document.documentElement.lang === "en" ? "en" : "ar";
    // Drop the tokens from the address bar and history right away.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!hasTokens) {
      window.location.replace(`/${locale}/login?error=link_invalid`);
      return;
    }
    const type = p.get("type");
    supabaseBrowser()
      .auth.setSession({ access_token: p.get("access_token")!, refresh_token: p.get("refresh_token")! })
      .then(({ error }) => {
        if (error) return window.location.replace(`/${locale}/login?error=link_invalid`);
        window.location.replace(`/${locale}/${type === "recovery" ? "reset-password" : "dashboard"}`);
      })
      .catch(() => window.location.replace(`/${locale}/login?error=link_invalid`));
  }, []);
  return null;
}
