import { NextResponse, type NextRequest } from "next/server";
import { getPublicMenu } from "@/server/menu/public";
import { isValidSlug } from "@/lib/slug";
import { publicSiteUrl } from "@/lib/site";

/** Short link /m/{slug} → /{default_locale}/m/{slug}, preserving ?src=qr etc. */
export async function GET(request: NextRequest, ctx: RouteContext<"/m/[slug]">) {
  const { slug } = await ctx.params;
  const normalized = slug.toLowerCase();
  const search = request.nextUrl.search;
  if (!isValidSlug(normalized)) return NextResponse.redirect(new URL(`/ar/m/${encodeURIComponent(normalized)}`, publicSiteUrl()));
  const menu = await getPublicMenu(normalized);
  const locale = menu?.restaurant.default_locale ?? "ar";
  return NextResponse.redirect(new URL(`/${locale}/m/${normalized}${search}`, publicSiteUrl()), 307);
}
