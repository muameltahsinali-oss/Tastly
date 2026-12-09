import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { LOCALE_COOKIE, isLocale, negotiateLocale } from "@/i18n/config";
import { supabasePublicKey, supabaseUrl } from "@/lib/supabase/keys";

const PROTECTED = /^\/(ar|en)\/(dashboard|onboarding)(\/|$)/;
const AUTH_PAGES = /^\/(ar|en)\/(login|signup)(\/|$)/;
// The cashier screen (pos) refreshes the owner's session too; cashiers use their own PIN cookie.
const NEEDS_SESSION = /^\/(ar|en)\/(dashboard|onboarding|pos|login|signup|forgot-password|reset-password)(\/|$)/;

/**
 * 1. Adds the locale prefix to unprefixed page URLs.
 * 2. Refreshes the Supabase session cookie for app pages (not for public menus).
 * 3. Optimistic redirects for signed-out / signed-in users. Real authorization
 *    happens again in the Data Access Layer (src/server/auth.ts) and in RLS.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  // Email links that Supabase sent to the Site URL root instead of /auth/confirm
  // (redirect not on its allow-list): finish them in the confirm handler, not the home page.
  if (pathname === "/" || /^\/(ar|en)\/?$/.test(pathname)) {
    const params = request.nextUrl.searchParams;
    const loc = isLocale(first) ? first : negotiateLocale(request.headers.get("accept-language"));
    if (params.has("code")) {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/confirm";
      url.search = `?code=${encodeURIComponent(params.get("code")!)}&next=${encodeURIComponent(`/${loc}/dashboard`)}`;
      return NextResponse.redirect(url);
    }
    if (params.has("error_code")) {
      const url = request.nextUrl.clone();
      url.pathname = `/${loc}/login`;
      url.search = "?error=link_invalid";
      return NextResponse.redirect(url);
    }
  }

  if (!isLocale(first)) {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale = isLocale(cookieLocale)
      ? cookieLocale
      : negotiateLocale(request.headers.get("accept-language"));
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  if (!NEEDS_SESSION.test(pathname)) {
    return NextResponse.next();
  }

  const sbUrl = supabaseUrl();
  const sbKey = supabasePublicKey();
  if (!sbUrl || !sbKey) {
    // Misconfigured deployment: let auth pages render (their actions report the error)
    // and keep protected pages locked.
    if (PROTECTED.test(pathname)) {
      return NextResponse.redirect(new URL(`/${first}/login`, request.url));
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    sbUrl,
    sbKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getClaims() validates the JWT (and refreshes it when expired).
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn && PROTECTED.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/login`;
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectWithCookies(url, response);
  }
  if (signedIn && AUTH_PAGES.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${first}/dashboard`;
    url.search = "";
    return redirectWithCookies(url, response);
  }

  response.cookies.set(LOCALE_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}

export const config = {
  matcher: [
    // Everything except API, auth callbacks, short menu links, Next internals and files with extensions
    "/((?!api|auth|m/|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
