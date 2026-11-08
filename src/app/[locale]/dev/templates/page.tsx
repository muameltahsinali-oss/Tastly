import { Suspense } from "react";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { DevTemplatePreview } from "./preview";

/** Development-only visual QA for the four templates with sample content. */
export default async function DevTemplates() {
  if (process.env.NODE_ENV === "production") notFound();
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "ar";
  return (
    <Suspense fallback={null}>
      <DevTemplatePreview locale={locale} strings={getMessages(locale).publicMenu} />
    </Suspense>
  );
}
