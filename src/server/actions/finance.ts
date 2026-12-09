"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parsePrice } from "@/lib/money";
import { assertRestaurant } from "@/server/auth";
import { action, AppError, type ActionResult } from "@/server/result";
import { mapDbError } from "@/server/orders/service";

const uuid = z.string().uuid();
const optionalName = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null));
const positiveNumber = z
  .union([z.number(), z.string()])
  .transform((v, ctx) => {
    const n = typeof v === "number" ? v : Number(String(v).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/,/g, ""));
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: "custom", message: "invalid_number" });
      return z.NEVER;
    }
    return n;
  });
const money = z.union([z.number(), z.string()]).transform((v, ctx) => {
  const n = parsePrice(v);
  if (n === null) {
    ctx.addIssue({ code: "custom", message: "invalid_price" });
    return z.NEVER;
  }
  return n;
});

const ingredientSchema = z
  .object({
    name_ar: optionalName(80),
    name_en: optionalName(80),
    unit: z.enum(["kg", "g", "l", "ml", "piece"]),
    low_stock_threshold: positiveNumber.pipe(z.number().min(0).max(1e9)).default(0),
  })
  .refine((v) => Boolean(v.name_ar || v.name_en), { message: "name_required", path: ["name_ar"] });

/* ---------------------------------------------------------------- ingredients */

export async function createIngredientAction(input: {
  name_ar?: string | null;
  name_en?: string | null;
  unit: string;
  low_stock_threshold?: number | string;
  opening_qty?: number | string;
  cost_per_unit?: number | string;
}): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const base = ingredientSchema.parse(input);
    const opening = positiveNumber.pipe(z.number().min(0).max(1e9)).parse(input.opening_qty ?? 0);
    const cost = money.pipe(z.number().min(0)).parse(input.cost_per_unit ?? 0);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ingredients")
      .insert({ ...base, restaurant_id: restaurant.id, stock_qty: opening, cost_per_unit: cost })
      .select("id")
      .single();
    if (error || !data) throw error ?? new Error("insert failed");
    return { id: data.id };
  });
}

export async function updateIngredientAction(input: {
  id: string;
  name_ar?: string | null;
  name_en?: string | null;
  unit: string;
  low_stock_threshold?: number | string;
  is_active?: boolean;
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const base = ingredientSchema.parse(input);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ingredients")
      .update({ ...base, ...(input.is_active !== undefined ? { is_active: Boolean(input.is_active) } : {}) })
      .eq("id", uuid.parse(input.id))
      .eq("restaurant_id", restaurant.id)
      .select("id");
    if (error) throw error;
    if (!data?.length) throw new AppError("notFound");
    return null;
  });
}

export async function deleteIngredientAction(id: string): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("ingredients").delete().eq("id", uuid.parse(id)).eq("restaurant_id", restaurant.id);
    if (error) throw error;
    return null;
  });
}

/** Purchase: quantity in the ingredient's unit + the total paid. Updates weighted-average cost. */
export async function recordPurchaseAction(input: {
  ingredientId: string;
  quantity: number | string;
  totalCost: number | string;
  note?: string | null;
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const qty = positiveNumber.pipe(z.number().positive().max(1e9)).parse(input.quantity);
    const total = money.pipe(z.number().min(0)).parse(input.totalCost);
    const { error } = await supabaseAdmin().rpc("record_purchase", {
      p_restaurant_id: restaurant.id,
      p_ingredient_id: uuid.parse(input.ingredientId),
      p_quantity: qty,
      p_total_cost: total,
      p_note: z.string().trim().max(200).nullable().optional().parse(input.note) ?? null,
    });
    if (error) throw mapDbError(error);
    return null;
  });
}

/** Stock count correction (set the real quantity) or waste (amount thrown away). */
export async function adjustStockAction(input: {
  ingredientId: string;
  mode: "count" | "waste";
  quantity: number | string;
  currentQty: number;
  note?: string | null;
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const qty = positiveNumber.pipe(z.number().min(0).max(1e9)).parse(input.quantity);
    const ingredientId = uuid.parse(input.ingredientId);
    // Read the current stock server-side; never trust the client's number.
    const supabase = await createSupabaseServerClient();
    const { data: ing } = await supabase.from("ingredients").select("stock_qty").eq("id", ingredientId).eq("restaurant_id", restaurant.id).maybeSingle();
    if (!ing) throw new AppError("notFound");
    const delta = input.mode === "count" ? qty - Number(ing.stock_qty) : -qty;
    if (delta === 0) return null;
    const { error } = await supabaseAdmin().rpc("adjust_stock", {
      p_restaurant_id: restaurant.id,
      p_ingredient_id: ingredientId,
      p_type: input.mode === "count" ? "adjustment" : "waste",
      p_quantity: delta,
      p_note: z.string().trim().max(200).nullable().optional().parse(input.note) ?? null,
    });
    if (error) throw mapDbError(error);
    return null;
  });
}

/* -------------------------------------------------------------------- recipes */

export async function saveRecipeAction(input: {
  productId: string;
  items: { ingredient_id: string; quantity: number | string }[];
}): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const productId = uuid.parse(input.productId);
    const items = z
      .array(z.object({ ingredient_id: uuid, quantity: positiveNumber.pipe(z.number().positive().max(1e6)) }))
      .max(40)
      .parse(input.items);
    const supabase = await createSupabaseServerClient();
    const { data: product } = await supabase.from("products").select("id").eq("id", productId).eq("restaurant_id", restaurant.id).maybeSingle();
    if (!product) throw new AppError("notFound");
    const { error: delError } = await supabase.from("recipe_items").delete().eq("product_id", productId).eq("restaurant_id", restaurant.id);
    if (delError) throw delError;
    if (items.length) {
      const unique = Array.from(new Map(items.map((i) => [i.ingredient_id, i])).values());
      const { error } = await supabase
        .from("recipe_items")
        .insert(unique.map((i) => ({ product_id: productId, ingredient_id: i.ingredient_id, quantity: i.quantity, restaurant_id: restaurant.id })));
      if (error) throw error;
    }
    return null;
  });
}

/* ------------------------------------------------------------------- expenses */

const expenseSchema = z.object({
  category: z.enum(["rent", "salaries", "utilities", "supplies", "marketing", "maintenance", "other"]),
  amount: money.pipe(z.number().positive().max(1e11)),
  note: z.string().trim().max(300).nullable().optional().transform((v) => v || null),
  spent_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function saveExpenseAction(input: {
  id?: string;
  category: string;
  amount: number | string;
  note?: string | null;
  spent_on: string;
}): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const data = expenseSchema.parse(input);
    const supabase = await createSupabaseServerClient();
    if (input.id) {
      const { data: row, error } = await supabase
        .from("expenses")
        .update(data)
        .eq("id", uuid.parse(input.id))
        .eq("restaurant_id", restaurant.id)
        .select("id")
        .single();
      if (error || !row) throw new AppError("notFound");
      return { id: row.id };
    }
    const { data: row, error } = await supabase.from("expenses").insert({ ...data, restaurant_id: restaurant.id }).select("id").single();
    if (error || !row) throw error ?? new Error("insert failed");
    return { id: row.id };
  });
}

export async function deleteExpenseAction(id: string): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("expenses").delete().eq("id", uuid.parse(id)).eq("restaurant_id", restaurant.id);
    if (error) throw error;
    return null;
  });
}
