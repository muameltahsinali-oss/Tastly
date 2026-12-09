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
  | "whatsapp_order"
  | "order_placed";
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
  cashier_ordering: boolean;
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

export type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";
export type OrderSource = "qr" | "pos";
export type PaymentStatus = "unpaid" | "paid" | "refunded";
export type PaymentMethod = "cash" | "card" | "other";
export type StockUnit = "kg" | "g" | "l" | "ml" | "piece";
export type StockMovementType = "purchase" | "sale" | "adjustment" | "waste" | "return";
export type ExpenseCategory = "rent" | "salaries" | "utilities" | "supplies" | "marketing" | "maintenance" | "other";

export type StaffRow = {
  id: string;
  restaurant_id: string;
  name: string;
  role: "cashier";
  pin_hash: string;
  is_active: boolean;
  failed_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  created_at: string;
};

export type OrderRow = {
  id: string;
  restaurant_id: string;
  number: number;
  business_date: string;
  source: OrderSource;
  status: OrderStatus;
  table_label: string | null;
  customer_note: string | null;
  currency: string;
  subtotal: number;
  discount: number;
  total: number;
  cost_total: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  paid_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_by_staff: string | null;
  public_token: string;
  created_at: string;
  updated_at: string;
};

export type OrderItemRow = {
  id: string;
  order_id: string;
  restaurant_id: string;
  product_id: string | null;
  name_ar: string | null;
  name_en: string | null;
  options: { kind: OptionKind; name_ar: string | null; name_en: string | null; price: number }[];
  unit_price: number;
  quantity: number;
  line_total: number;
  unit_cost: number;
  created_at: string;
};

export type IngredientRow = Timestamps & {
  id: string;
  restaurant_id: string;
  name_ar: string | null;
  name_en: string | null;
  unit: StockUnit;
  cost_per_unit: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
};

export type RecipeItemRow = { product_id: string; ingredient_id: string; restaurant_id: string; quantity: number };

export type StockMovementRow = {
  id: number;
  restaurant_id: string;
  ingredient_id: string;
  type: StockMovementType;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  order_id: string | null;
  note: string | null;
  created_at: string;
};

export type ExpenseRow = {
  id: string;
  restaurant_id: string;
  category: ExpenseCategory;
  amount: number;
  note: string | null;
  spent_on: string;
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
          | "cashier_ordering"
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
      staff: Table<StaffRow, Optional<StaffRow, "id" | "created_at" | "role" | "is_active" | "failed_attempts" | "locked_until" | "last_login_at">>;
      orders: Table<OrderRow, Partial<OrderRow>>;
      order_items: Table<OrderItemRow, Partial<OrderItemRow>>;
      ingredients: Table<
        IngredientRow,
        Optional<IngredientRow, "id" | "created_at" | "updated_at" | "cost_per_unit" | "stock_qty" | "low_stock_threshold" | "is_active" | "name_ar" | "name_en">
      >;
      recipe_items: Table<RecipeItemRow, RecipeItemRow>;
      stock_movements: Table<StockMovementRow, Partial<StockMovementRow>>;
      expenses: Table<ExpenseRow, Optional<ExpenseRow, "id" | "created_at" | "note" | "spent_on">>;
      rate_limits: Table<
        { key: string; window_start: string; hits: number },
        { key: string; window_start: string; hits?: number }
      >;
    };
    Views: { [_ in never]: never };
    Functions: {
      owns_restaurant: { Args: { rid: string }; Returns: boolean };
      place_order: {
        Args: { p_restaurant_id: string; p_source: OrderSource; p_items: Json; p_table: string | null; p_note: string | null; p_staff_id: string | null; p_tz?: string };
        Returns: Json;
      };
      pay_order: { Args: { p_restaurant_id: string; p_order_id: string; p_method: PaymentMethod; p_discount?: number }; Returns: Json };
      set_order_status: { Args: { p_restaurant_id: string; p_order_id: string; p_status: OrderStatus }; Returns: undefined };
      cancel_order: { Args: { p_restaurant_id: string; p_order_id: string; p_reason: string | null }; Returns: undefined };
      record_purchase: {
        Args: { p_restaurant_id: string; p_ingredient_id: string; p_quantity: number; p_total_cost: number; p_note: string | null };
        Returns: Json;
      };
      adjust_stock: {
        Args: { p_restaurant_id: string; p_ingredient_id: string; p_type: StockMovementType; p_quantity: number; p_note: string | null };
        Returns: Json;
      };
      finance_report: { Args: { p_restaurant_id: string; p_from: string; p_to: string; p_tz?: string }; Returns: Json };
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
      order_status: OrderStatus;
      order_source: OrderSource;
      payment_status: PaymentStatus;
      payment_method: PaymentMethod;
      stock_unit: StockUnit;
      stock_movement_type: StockMovementType;
      expense_category: ExpenseCategory;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
