import type { BusinessType, Locale, MenuTemplate } from "@/lib/supabase/database.types";
import type { ThemeSettings } from "@/lib/validation";

/** Public-safe menu shape. Only fields that may be shown to guests. */
export type PublicOption = { id: string; name_ar: string | null; name_en: string | null; price: number };

export type PublicProduct = {
  id: string;
  category_id: string | null;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  price: number;
  currency: string;
  image_url: string | null;
  is_available: boolean;
  is_featured: boolean;
  tags: string[];
  variants: PublicOption[];
  addons: PublicOption[];
};

export type PublicCategory = {
  id: string;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  image_url: string | null;
  products: PublicProduct[];
};

export type PublicRestaurant = {
  id: string;
  slug: string;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  business_type: BusinessType;
  logo_url: string | null;
  cover_url: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  maps_url: string | null;
  instagram: string | null;
  currency: string;
  default_locale: Locale;
  locales: Locale[];
  template: MenuTemplate;
  theme: ThemeSettings;
  whatsapp_ordering: boolean;
  /** Guests can send orders straight to the cashier screen. */
  cashier_ordering: boolean;
  is_published: boolean;
};

export type PublicMenu = {
  restaurant: PublicRestaurant;
  categories: PublicCategory[];
};

export const UNCATEGORIZED_ID = "uncategorized";
