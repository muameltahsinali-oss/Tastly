"use client";

import type { MenuTemplate } from "@/lib/supabase/database.types";
import type { Messages } from "@/i18n/messages/en";
import { MenuProvider } from "@/features/public-menu/engine";
import type { PublicMenu } from "@/features/public-menu/types";
import { EditorialTemplate } from "./editorial";
import { HeritageTemplate } from "./heritage";
import { LuxuryTemplate } from "./luxury";
import { VibrantTemplate } from "./vibrant";


const COMPONENTS: Record<MenuTemplate, () => React.JSX.Element> = {
  editorial: EditorialTemplate,
  vibrant: VibrantTemplate,
  luxury: LuxuryTemplate,
  heritage: HeritageTemplate,
};

/** Renders any template from the same menu data. Switching templates never touches data. */
export function MenuRenderer({
  menu,
  locale,
  strings,
  template,
  preview = false,
}: {
  menu: PublicMenu;
  locale: "ar" | "en";
  strings: Messages["publicMenu"];
  template?: MenuTemplate;
  preview?: boolean;
}) {
  const Template = COMPONENTS[template ?? menu.restaurant.template] ?? EditorialTemplate;
  return (
    <MenuProvider menu={menu} locale={locale} strings={strings} preview={preview}>
      <Template />
    </MenuProvider>
  );
}
