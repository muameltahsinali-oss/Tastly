import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import { Toaster } from "sonner";
import { dirOf, isLocale, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { publicSiteUrl } from "@/lib/site";
import "../globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic", "latin"],
  variable: "--font-plex-arabic",
  display: "swap",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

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
  themeColor: "#f7f5f2",
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${plexArabic.variable} ${inter.variable}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster
          position={locale === "ar" ? "bottom-left" : "bottom-right"}
          dir={dirOf(locale)}
          toastOptions={{ className: "font-sans" }}
        />
      </body>
    </html>
  );
}
