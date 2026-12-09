import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { El_Messiri, Fraunces, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import { Toaster } from "sonner";
import { dirOf, isLocale, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { publicSiteUrl } from "@/lib/site";
import { fontStack } from "@/lib/fonts";
import { AuthLinkHandler } from "@/features/auth/auth-link-handler";
import "../globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic", "latin"],
  variable: "--font-plex-arabic",
  display: "swap",
});
// Latin-only faces: no metric fallback alias. Its local Arial/Times would otherwise render
// Arabic glyphs before the Arabic font later in the stack.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", adjustFontFallback: false });
/* Display faces for headings: Fraunces (soft Latin serif) + El Messiri (elegant Arabic). */
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["SOFT", "opsz"], adjustFontFallback: false });
const messiri = El_Messiri({ weight: ["500", "600", "700"], subsets: ["arabic", "latin"], variable: "--font-messiri", display: "swap" });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await rootLocale();
  if (!isLocale(locale)) return {};
  const m = getMessages(locale);
  return {
    metadataBase: new URL(publicSiteUrl()),
    title: { default: m.landing.metaTitle, template: `%s · ${m.common.appName}` },
    description: m.landing.metaDescription,
    applicationName: "Tastly",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6efe3",
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!isLocale(locale)) notFound();
  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      className={`${plexArabic.variable} ${inter.variable} ${fraunces.variable} ${messiri.variable}`}
      // Stacks without next/font metric fallbacks so Arabic never renders in Arial/Times.
      style={
        {
          "--font-plex-arabic": fontStack(plexArabic),
          "--font-inter": fontStack(inter),
          "--font-fraunces": fontStack(fraunces),
          "--font-messiri": fontStack(messiri),
        } as React.CSSProperties
      }
    >
      <body className="min-h-dvh">
        {children}
        <AuthLinkHandler />
        <Toaster
          position={locale === "ar" ? "bottom-left" : "bottom-right"}
          dir={dirOf(locale)}
          toastOptions={{ className: "font-sans" }}
        />
      </body>
    </html>
  );
}
