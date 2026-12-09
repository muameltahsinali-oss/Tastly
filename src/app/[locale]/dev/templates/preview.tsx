"use client";

import { useSearchParams } from "next/navigation";
import type { MenuTemplate } from "@/lib/supabase/database.types";
import type { Messages } from "@/i18n/messages/en";
import { MenuRenderer } from "@/features/templates/registry";
import { sampleMenu } from "@/features/templates/sample-menu";

export function DevTemplatePreview({ locale, strings }: { locale: "ar" | "en"; strings: Messages["publicMenu"] }) {
  const sp = useSearchParams();
  const template = (sp.get("t") ?? "editorial") as MenuTemplate;
  const menu = sampleMenu({
    template,
    whatsapp_ordering: sp.get("cart") === "1",
    whatsapp: sp.get("cart") === "1" ? "9647701234567" : null,
    cashier_ordering: sp.get("order") === "1",
  });
  return <MenuRenderer menu={menu} locale={locale} strings={strings} preview />;
}
