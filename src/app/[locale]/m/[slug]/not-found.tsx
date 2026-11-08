import { locale as rootLocale } from "next/root-params";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { MenuNotFound } from "@/features/public-menu/status-pages";

export default async function NotFound() {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "ar";
  return <MenuNotFound locale={locale} strings={getMessages(locale).publicMenu} />;
}
