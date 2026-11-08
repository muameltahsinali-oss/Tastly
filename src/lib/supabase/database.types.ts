/**
 * Database types for the Tastly schema (supabase/migrations).
 * Hand-maintained to mirror the SQL; regenerate with
 * `npx supabase gen types typescript --project-id <id>` once the project is linked
 * and diff against this file.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type BusinessType =
  | "restaurant"
  | "cafe"
  | "bakery"
  | "dessert_shop"
  | "fast_food"
  | "fine_dining"
  | "other";
export type MenuTemplate = "editorial" | "vibrant" | "luxury" | "heritage";
export type PlanTier = "free" | "pro" | "business";
export type OptionKind = "variant" | "addon";
export type EventType =
  | "menu_view"
  | "category_view"
  | "product_view"
  | "search"
  | "language_switch"
  | "share"
  | "whatsapp_order";
export type Locale = "ar" | "en";

type Timestamps = { created_at: string; updated_at: string };

export type RestaurantRow = Timestamps & {
  id: string;
  owner_id: string;
  slug: string;
  name_ar: string | null;
  name_en: string | null;
  business_type: BusinessType;
  description_ar: string | null;
  description_en: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  maps_url: string | null;
  instagram: string | null;
  logo_path: string | null;
  cover_path: string | null;
  default_locale: Locale;
  locales: Locale[];
  currency: string;
  template: MenuTemplate;
  theme: Json;
  whatsapp_ordering: boolean;
  is_published: boolean;
  published_at: string | null;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  plan: PlanTier;
};

export type CategoryRow = Timestamps & {
  id: string;
  restaurant_id: string;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  image_path: string | null;
  position: number;
  is_active: boolean;
};

export type ProductRow = Timestamps & {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  price: number;
  currency: string | null;
  image_path: string | null;
  is_available: boolean;
  is_featured: boolean;
  tags: string[];
  position: number;
};

export type ProductOptionRow = {
  id: string;
  restaurant_id: string;
  product_id: string;
  kind: OptionKind;
  name_ar: string | null;
  name_en: string | null;
  price: number;
  position: number;
  created_at: string;
};

export type AnalyticsEventRow = {
  id: number;
  restaurant_id: string;
  type: EventType;
  product_id: string | null;
  category_id: string | null;
  visitor_id: string;
  session_id: string;
  source: "qr" | "direct" | "share" | "referral";
  locale: Locale | null;
  device: "mobile" | "tablet" | "desktop" | null;
  query: string | null;
  created_at: string;
};

export type AiUsageRow = {
  id: number;
  restaurant_id: string | null;
  user_id: string;
  feature: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  latency_ms: number;
  success: boolean;
  error_code: string | null;
  created_at: string;
};

export type AiInsightReportRow = {
  id: string;
  restaurant_id: string;
  period_from: string;
  period_to: string;
  locale: Locale;
  metrics: Json;
  report: Json;
  model: string;
  created_at: string;
};

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Insert, Update = Partial<Insert>, R extends Rel[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: R;
};

export type Database = {
  public: {
    Tables: {
      restaurants: Table<
        RestaurantRow,
        Optional<
          RestaurantRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "business_type"
          | "description_ar"
          | "description_en"
          | "phone"
          | "whatsapp"
          | "address"
          | "maps_url"
          | "instagram"
          | "logo_path"
          | "cover_path"
          | "default_locale"
          | "locales"
          | "currency"
          | "template"
          | "theme"
          | "whatsapp_ordering"
          | "is_published"
          | "published_at"
          | "onboarding_step"
          | "onboarding_completed_at"
          | "plan"
          | "name_ar"
          | "name_en"
        >
      >;
      categories: Table<
        CategoryRow,
        Optional<
          CategoryRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "description_ar"
          | "description_en"
          | "image_path"
          | "position"
          | "is_active"
          | "name_ar"
          | "name_en"
        >
      >;
      products: Table<
        ProductRow,
        Optional<
          ProductRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "category_id"
          | "description_ar"
          | "description_en"
          | "currency"
          | "image_path"
          | "is_available"
          | "is_featured"
          | "tags"
          | "position"
          | "name_ar"
          | "name_en"
        >,
        Partial<ProductRow>,
        [
          {
            foreignKeyName: "products_category_same_tenant";
            columns: ["category_id", "restaurant_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "restaurant_id"];
          },
        ]
      >;
      product_options: Table<
        ProductOptionRow,
        Optional<ProductOptionRow, "id" | "created_at" | "position" | "name_ar" | "name_en">,
        Partial<ProductOptionRow>,
        [
          {
            foreignKeyName: "product_options_product_same_tenant";
            columns: ["product_id", "restaurant_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id", "restaurant_id"];
          },
        ]
      >;
      analytics_events: Table<
        AnalyticsEventRow,
        Optional<
          AnalyticsEventRow,
          "id" | "created_at" | "product_id" | "category_id" | "source" | "locale" | "device" | "query"
        >
      >;
      ai_usage: Table<
        AiUsageRow,
        Optional<
          AiUsageRow,
          "id" | "created_at" | "restaurant_id" | "input_tokens" | "output_tokens" | "latency_ms" | "error_code"
        >
      >;
      ai_insight_reports: Table<
        AiInsightReportRow,
        Optional<AiInsightReportRow, "id" | "created_at">
      >;
      rate_limits: Table<
        { key: string; window_start: string; hits: number },
        { key: string; window_start: string; hits?: number }
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      owns_restaurant: { Args: { rid: string }; Returns: boolean };
      rate_limit_hit: {
        Args: { p_key: string; p_window_seconds: number; p_max: number };
        Returns: boolean;
      };
      analytics_report: {
        Args: { p_restaurant_id: string; p_from: string; p_to: string; p_tz?: string };
        Returns: Json;
      };
      save_product: {
        Args: { p_restaurant_id: string; p_product_id: string | null; p_data: Json; p_options: Json };
        Returns: string;
      };
      reorder_categories: { Args: { p_restaurant_id: string; p_ids: string[] }; Returns: undefined };
      reorder_products: {
        Args: { p_restaurant_id: string; p_category_id: string | null; p_ids: string[] };
        Returns: undefined;
      };
      delete_category: {
        Args: { p_restaurant_id: string; p_category_id: string; p_delete_products: boolean };
        Returns: number;
      };
      import_products: {
        Args: { p_restaurant_id: string; p_new_categories: Json; p_items: Json };
        Returns: Json;
      };
    };
    Enums: {
      business_type: BusinessType;
      menu_template: MenuTemplate;
      plan_tier: PlanTier;
      option_kind: OptionKind;
      event_type: EventType;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
