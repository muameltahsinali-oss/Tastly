"use client";

import { useSearchParams } from "next/navigation";
import { summarizeFinance } from "@/lib/finance";
import { dishCosting } from "@/lib/finance";
import type { OrderItemRow, OrderRow } from "@/lib/supabase/database.types";
import { DashboardShell } from "@/features/dashboard/shell";
import { PosApp } from "@/features/pos/pos-app";
import { PosLogin } from "@/features/pos/pos-login";
import { FinanceView } from "@/features/finance/finance-view";
import { OrdersView } from "@/features/finance/orders-view";
import { ExpensesView } from "@/features/finance/expenses-view";
import { InventoryView } from "@/features/finance/inventory-view";
import { CostingView } from "@/features/finance/costing-view";
import { StaffView } from "@/features/finance/staff-view";
import { sampleMenu } from "@/features/templates/sample-menu";

/** Development-only visual QA for cashier + finance screens with mock data (no database). */
const RID = "00000000-0000-4000-8000-00000000aaaa";
const iso = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();
const today = new Date().toISOString().slice(0, 10);

function mockOrders() {
  const menu = sampleMenu();
  const all = menu.categories.flatMap((c) => c.products).filter((p) => p.is_available);
  const mk = (n: number, status: OrderRow["status"], source: OrderRow["source"], mins: number, pay: OrderRow["payment_status"], idx: number[], table: string | null, note: string | null = null) => {
    const items: OrderItemRow[] = idx.map((i, k) => ({
      id: `item-${n}-${k}`,
      order_id: `order-${n}`,
      restaurant_id: RID,
      product_id: all[i].id,
      name_ar: all[i].name_ar,
      name_en: all[i].name_en,
      options: k === 0 && all[i].variants.length ? [{ kind: "variant", name_ar: all[i].variants[1].name_ar, name_en: all[i].variants[1].name_en, price: all[i].variants[1].price }] : [],
      unit_price: all[i].price,
      quantity: k === 0 ? 2 : 1,
      line_total: all[i].price * (k === 0 ? 2 : 1),
      unit_cost: Math.round(all[i].price * 0.32),
      created_at: iso(mins),
    }));
    const subtotal = items.reduce((s, i) => s + i.line_total, 0);
    return {
      id: `order-${n}`,
      restaurant_id: RID,
      number: n,
      business_date: today,
      source,
      status,
      table_label: table,
      customer_note: note,
      currency: "IQD",
      subtotal,
      discount: 0,
      total: subtotal,
      cost_total: Math.round(subtotal * 0.32),
      payment_status: pay,
      payment_method: pay === "paid" ? "cash" : null,
      paid_at: pay === "paid" ? iso(mins - 5) : null,
      completed_at: status === "completed" ? iso(mins - 5) : null,
      cancelled_at: null,
      cancel_reason: null,
      created_by_staff: null,
      public_token: "",
      created_at: iso(mins),
      updated_at: iso(mins),
      items,
    } satisfies OrderRow & { items: OrderItemRow[] };
  };
  return [
    mk(14, "new", "qr", 1, "unpaid", [0, 7], "7", "بدون بصل من فضلك"),
    mk(13, "new", "pos", 4, "unpaid", [4, 9, 11], "3"),
    mk(12, "preparing", "qr", 11, "unpaid", [2], "12"),
    mk(11, "preparing", "pos", 24, "paid", [5, 6], null),
    mk(10, "ready", "pos", 31, "unpaid", [1, 10], "5"),
    mk(9, "completed", "pos", 55, "paid", [3], "2"),
    mk(8, "completed", "qr", 80, "paid", [0, 12], "9"),
  ];
}

function mockFinance() {
  const days = 30;
  const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const by_day = Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10);
    const revenue = Math.round((600_000 + Math.sin(i / 2) * 180_000 + (i % 7 === 4 ? 350_000 : 0)) / 1000) * 1000;
    return { day, revenue, cogs: Math.round(revenue * 0.31), orders: Math.round(revenue / 38_000) };
  });
  const revenue = by_day.reduce((s, d) => s + d.revenue, 0);
  const cogs = by_day.reduce((s, d) => s + d.cogs, 0);
  return summarizeFinance(
    { key: "d30", from, to: by_day[days - 1].day, days },
    {
      revenue,
      gross_sales: revenue + 420_000,
      discounts: 420_000,
      cogs,
      orders: by_day.reduce((s, d) => s + d.orders, 0),
      expenses: 18_850_000,
      expenses_by_category: { rent: 6_000_000, salaries: 9_500_000, utilities: 1_200_000, supplies: 650_000, marketing: 1_500_000 },
      payment_methods: { cash: 312, card: 168, other: 9 },
      sources: { pos: 301, qr: 188 },
      cancelled: 7,
      by_day,
      products: [
        { product_id: "a", name_ar: "كباب الدار", name_en: "House Kebab", quantity: 182, revenue: 2_912_000, cost: 935_000 },
        { product_id: "b", name_ar: "مسگوف على الحطب", name_en: "Wood-fired Masgouf", quantity: 41, revenue: 2_255_000, cost: 838_000 },
        { product_id: "c", name_ar: "قوزي على تمن", name_en: "Quzi with Amber Rice", quantity: 63, revenue: 1_764_000, cost: 567_000 },
        { product_id: "d", name_ar: "دولمة الدار", name_en: "House Dolma", quantity: 77, revenue: 1_386_000, cost: 0 },
        { product_id: "e", name_ar: "شاي بالهيل", name_en: "Cardamom Tea", quantity: 402, revenue: 603_000, cost: 38_000 },
      ],
    },
  );
}

const ingredients = [
  { key: "lamb", ar: "لحم غنم", en: "Lamb", unit: "kg" as const, cost: 18000, stock: 21.4, low: 6, usedIn: 6 },
  { key: "carp", ar: "سمك شبوط", en: "Carp", unit: "piece" as const, cost: 16000, stock: 3, low: 4, usedIn: 1 },
  { key: "rice", ar: "رز عنبر", en: "Amber rice", unit: "kg" as const, cost: 3000, stock: 33, low: 8, usedIn: 3 },
  { key: "bread", ar: "خبز تنور", en: "Tannour bread", unit: "piece" as const, cost: 250, stock: 260, low: 80, usedIn: 4 },
  { key: "geymar", ar: "قيمر عرب", en: "Geymar cream", unit: "kg" as const, cost: 14000, stock: 0.9, low: 1.5, usedIn: 1 },
  { key: "tea", ar: "شاي سيلاني", en: "Ceylon tea", unit: "kg" as const, cost: 16000, stock: 2.7, low: 0.5, usedIn: 1 },
].map((i, idx) => ({
  id: `ing-${idx}`,
  restaurant_id: RID,
  name_ar: i.ar,
  name_en: i.en,
  unit: i.unit,
  cost_per_unit: i.cost,
  stock_qty: i.stock,
  low_stock_threshold: i.low,
  is_active: true,
  created_at: iso(9000),
  updated_at: iso(60),
  usedIn: i.usedIn,
  value: Math.round(i.stock * i.cost),
  low: i.stock <= i.low,
}));

export function DevScreens({ locale }: { locale: "ar" | "en" }) {
  const sp = useSearchParams();
  const s = sp.get("s") ?? "finance";
  const menu = sampleMenu();
  if (s === "pos") {
    return (
      <PosApp
        restaurant={{ id: RID, slug: "sample", name: locale === "ar" ? "دار الياسمين" : "Dar Al Yasmin", currency: "IQD" }}
        actor={{ kind: "staff", name: "سارة" }}
        categories={menu.categories}
        initialOrders={mockOrders()}
      />
    );
  }
  if (s === "login") {
    return <PosLogin slug="sample" restaurantName={locale === "ar" ? "دار الياسمين" : "Dar Al Yasmin"} staff={[{ id: "s1", name: "سارة" }, { id: "s2", name: "علي" }, { id: "s3", name: "Rana" }]} />;
  }
  const products = menu.categories.flatMap((c) => c.products);
  const view =
    s === "orders" ? (
      <OrdersView orders={mockOrders().map((o) => ({ ...o, staffName: o.source === "pos" ? "سارة" : null }))} total={64} page={0} pageSize={30} currency="IQD" slug="sample" />
    ) : s === "expenses" ? (
      <ExpensesView
        currency="IQD"
        month={today.slice(0, 7)}
        today={today}
        expenses={[
          { id: "e1", restaurant_id: RID, category: "rent", amount: 6_000_000, note: "إيجار البيت التراثي", spent_on: `${today.slice(0, 7)}-01`, created_at: iso(100) },
          { id: "e2", restaurant_id: RID, category: "utilities", amount: 1_200_000, note: "كهرباء ومولدة", spent_on: `${today.slice(0, 7)}-10`, created_at: iso(90) },
          { id: "e3", restaurant_id: RID, category: "marketing", amount: 500_000, note: null, spent_on: `${today.slice(0, 7)}-15`, created_at: iso(80) },
        ]}
      />
    ) : s === "inventory" ? (
      <InventoryView
        currency="IQD"
        ingredients={ingredients}
        movements={[
          { id: 1, restaurant_id: RID, ingredient_id: "ing-0", type: "sale", quantity: -0.5, unit_cost: 18000, total_cost: 9000, order_id: "o", note: null, created_at: iso(30) },
          { id: 2, restaurant_id: RID, ingredient_id: "ing-1", type: "purchase", quantity: 10, unit_cost: 16000, total_cost: 160000, order_id: null, note: "Supplier delivery", created_at: iso(300) },
          { id: 3, restaurant_id: RID, ingredient_id: "ing-4", type: "waste", quantity: -0.2, unit_cost: 14000, total_cost: 2800, order_id: null, note: null, created_at: iso(600) },
        ]}
      />
    ) : s === "costing" ? (
      <CostingView
        currency="IQD"
        ingredients={ingredients.map((i) => ({ id: i.id, name_ar: i.name_ar, name_en: i.name_en, unit: i.unit, cost_per_unit: i.cost_per_unit }))}
        rows={products.map((p, idx) => {
          const recipe = idx % 3 === 2 ? [] : [{ ingredient_id: "ing-0", quantity: 0.25, cost_per_unit: 18000, unit: "kg", name_ar: "لحم غنم", name_en: "Lamb" }, { ingredient_id: "ing-3", quantity: 2, cost_per_unit: 250, unit: "piece", name_ar: "خبز تنور", name_en: "Tannour bread" }];
          return { id: p.id, name_ar: p.name_ar, name_en: p.name_en, category_id: p.category_id, price: p.price, recipe, ...dishCosting(p.price, recipe) };
        })}
      />
    ) : s === "staff" ? (
      <StaffView
        cashierOrdering
        cashierUrl={`http://localhost:3000/${locale}/pos/sample`}
        staff={[
          { id: "s1", restaurant_id: RID, name: "سارة", role: "cashier", is_active: true, failed_attempts: 0, locked_until: null, last_login_at: iso(40), created_at: iso(9000) },
          { id: "s2", restaurant_id: RID, name: "علي", role: "cashier", is_active: false, failed_attempts: 0, locked_until: null, last_login_at: null, created_at: iso(9000) },
        ]}
      />
    ) : (
      <FinanceView data={mockFinance()} currency="IQD" lowStock={ingredients.filter((i) => i.low)} />
    );
  return (
    <DashboardShell restaurantName={locale === "ar" ? "دار الياسمين" : "Dar Al Yasmin"} slug="sample" published userName="Mustafa Ahmed" userEmail="owner@example.com">
      {view}
    </DashboardShell>
  );
}
