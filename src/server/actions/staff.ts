"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashPin, PIN_PATTERN } from "@/lib/pos-crypto";
import { assertRestaurant } from "@/server/auth";
import { action, AppError, type ActionResult } from "@/server/result";

const nameSchema = z.string().trim().min(1, "required").max(60);
const pinSchema = z.string().regex(PIN_PATTERN, "invalid_pin");

export async function createStaffAction(input: { name: string; pin: string }): Promise<ActionResult<{ id: string }>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const name = nameSchema.parse(input.name);
    const pin = pinSchema.parse(input.pin);
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase.from("staff").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurant.id);
    if ((count ?? 0) >= 20) throw new AppError("staffLimit");
    const { data, error } = await supabase
      .from("staff")
      .insert({ restaurant_id: restaurant.id, name, pin_hash: hashPin(pin) })
      .select("id")
      .single();
    if (error || !data) throw error ?? new Error("insert failed");
    return { id: data.id };
  });
}

export async function updateStaffAction(input: { id: string; name?: string; pin?: string; is_active?: boolean }): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const id = z.string().uuid().parse(input.id);
    const patch: { name?: string; pin_hash?: string; is_active?: boolean; failed_attempts?: number; locked_until?: null } = {};
    if (input.name !== undefined) patch.name = nameSchema.parse(input.name);
    if (input.pin) {
      patch.pin_hash = hashPin(pinSchema.parse(input.pin));
      patch.failed_attempts = 0;
      patch.locked_until = null;
    }
    if (input.is_active !== undefined) patch.is_active = z.boolean().parse(input.is_active);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("staff").update(patch).eq("id", id).eq("restaurant_id", restaurant.id).select("id");
    if (error) throw error;
    if (!data?.length) throw new AppError("notFound");
    return null;
  });
}

export async function deleteStaffAction(id: string): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("staff").delete().eq("id", z.string().uuid().parse(id)).eq("restaurant_id", restaurant.id);
    if (error) throw error;
    return null;
  });
}

export async function setCashierOrderingAction(enabled: boolean): Promise<ActionResult<null>> {
  return action(async () => {
    const { restaurant } = await assertRestaurant();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("restaurants").update({ cashier_ordering: z.boolean().parse(enabled) }).eq("id", restaurant.id);
    if (error) throw error;
    const { invalidateMenu } = await import("@/server/menu/cache");
    invalidateMenu(restaurant.id, restaurant.slug);
    return null;
  });
}
