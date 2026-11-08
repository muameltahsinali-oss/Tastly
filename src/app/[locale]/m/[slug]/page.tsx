import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { getPublicMenu } from "@/server/menu/public";
import { menuUrl } from "@/lib/site";
import { pick } from "@/lib/utils";
import { MenuRenderer } from "@/features/templates/registry";
import { ComingSoon } from "@/features/public-menu/status-pages";

export async function generateMetadata({ params }: PageProps<"/[locale]/m/[slug]">): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale: Locale = isLocale(l) ? l : "ar";
  const menu = await getPublicMenu(slug);
  if (!menu) return { title: getMessages(locale).publicMenu.notFoundTitle, robots: { index: false } };
  const r = menu.restaurant;
  const name = pick(locale, r.name_ar, r.name_en);
  const description =
    pick(locale, r.description_ar, r.description_en) ||
    `${name} — ${locale === "ar" ? "المنيو الرقمي" : "Digital menu"}`;
  const image = r.cover_url ?? r.logo_url;
  const languages = Object.fromEntries(r.locales.map((lc) => [lc, menuUrl(r.slug, lc)]));
  return {
    title: { absolute: `${name} · ${locale === "ar" ? "المنيو" : "Menu"}` },
    description,
    alternates: { canonical: menuUrl(r.slug, locale), languages },
    robots: r.is_published ? undefined : { index: false, follow: false },
    openGraph: {
      type: "website",
      title: name,
      description,
      url: menuUrl(r.slug, locale),
      locale: locale === "ar" ? "ar_IQ" : "en_US",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: name, description, images: image ? [image] : undefined },
  };
}

export default function PublicMenuPage({ params }: PageProps<"/[locale]/m/[slug]">) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuContent params={params} />
    </Suspense>
  );
}

async function MenuContent({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: l, slug } = await params;
  if (!isLocale(l)) notFound();
  const menu = await getPublicMenu(slug);
  if (!menu) notFound();
  const r = menu.restaurant;
  if (r.slug !== slug) redirect(`/${l}/m/${r.slug}`);
  if (!r.locales.includes(l)) redirect(`/${r.default_locale}/m/${r.slug}`);
  const m = getMessages(l);
  if (!r.is_published) return <ComingSoon locale={l} name={pick(l, r.name_ar, r.name_en)} strings={m.publicMenu} />;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": r.business_type === "cafe" ? "CafeOrCoffeeShop" : r.business_type === "bakery" ? "Bakery" : "Restaurant",
    name: pick(l, r.name_ar, r.name_en),
    url: menuUrl(r.slug, l),
    telephone: r.phone ?? undefined,
    address: r.address ?? undefined,
    image: r.cover_url ?? r.logo_url ?? undefined,
    hasMenu: {
      "@type": "Menu",
      hasMenuSection: menu.categories.map((c) => ({
        "@type": "MenuSection",
        name: pick(l, c.name_ar, c.name_en),
        hasMenuItem: c.products.map((p) => ({
          "@type": "MenuItem",
          name: pick(l, p.name_ar, p.name_en),
          description: pick(l, p.description_ar, p.description_en) || undefined,
          offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency },
        })),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped cannot break out of the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <MenuRenderer menu={menu} locale={l} strings={m.publicMenu} />
    </>
  );
}

function MenuSkeleton() {
  return (
    <div className="mx-auto max-w-3xl animate-pulse px-5 pt-10" aria-hidden>
      <div className="h-10 w-2/3 rounded bg-black/10" />
      <div className="mt-4 h-4 w-1/2 rounded bg-black/10" />
      <div className="mt-10 h-11 rounded bg-black/10" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="mt-6 flex gap-4">
          <div className="h-5 flex-1 rounded bg-black/10" />
          <div className="h-5 w-16 rounded bg-black/10" />
        </div>
      ))}
    </div>
  );
}
