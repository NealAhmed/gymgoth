"use server";
import { fixSpeedAsDistance } from "@/lib/workout-text";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { getOrCreateDay, getProfile, latestWeightKg } from "@/lib/data";
import { estimateBurn, toKg } from "@/lib/nutrition";
import { parseWorkouts } from "@/lib/ai/tasks";
import { totalsOf } from "@/lib/ai/tasks";
import type { MealItem } from "@/lib/ai/schemas";
import { friendlyAiError } from "@/lib/ai/errors";

type Result = { ok: true } | { ok: false, error: string };
const fail = (e: unknown): Result => ({ ok: false, error: friendlyAiError(e) });

// ---------- weight ----------
export async function logWeight(date: string, value: number, unit: "kg" | "lb", bodyFat?: number | null): Promise<Result> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("weights").upsert(
      { user_id: user.id, date, weight_kg: Math.round(toKg(value, unit) * 100) / 100, body_fat_pct: bodyFat ?? null, source: "manual" },
      { onConflict: "user_id,date" },
    );
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

// ---------- workouts ----------
export interface WorkoutInput {
  type: string; name: string; duration_min: number | null; intensity: number;
  distance_km: number | null; notes: string | null;
  sets: { exercise: string; reps: number | null; weight: number | null; unit: "kg" | "lb" }[];
}

export async function saveWorkouts(date: string, workouts: WorkoutInput[]): Promise<Result> {
  try {
    const { supabase, user } = await requireUser();
    const day = await getOrCreateDay(supabase, user.id, date);
    const weightKg = (await latestWeightKg(supabase, user.id)) ?? 75;
    for (const w of workouts) {
      const minutes = w.duration_min ?? (w.sets.length ? Math.max(15, w.sets.length * 3) : 30);
      const { data: row, error } = await supabase.from("workouts").insert({
        user_id: user.id, day_id: day.id, type: w.type, name: w.name || w.type,
        duration_min: w.duration_min, intensity: w.intensity, distance_km: w.distance_km, notes: w.notes,
        est_kcal_burned: estimateBurn(w.type, minutes, w.intensity, weightKg),
      }).select("id").single();
      if (error) throw error;
      if (w.sets.length) {
        const { error: e2 } = await supabase.from("workout_sets").insert(
          w.sets.map((s, i) => ({ user_id: user.id, workout_id: row.id, set_no: i + 1, ...s })),
        );
        if (e2) throw e2;
      }
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function deleteWorkout(id: string): Promise<Result> {
  try {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("workouts").delete().eq("id", id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function parseWorkoutText(text: string) {
  const { supabase, user } = await requireUser();
  const profile = await getProfile(supabase, user.id);
  try {
    return { ok: true as const, data: fixSpeedAsDistance(text, await parseWorkouts(profile.ai_provider, text, profile.weight_unit)) };
  } catch (e) { return fail(e) as { ok: false; error: string }; }
}

/** The most recent previous workout with the same name, to "repeat last session". */
export async function lastWorkoutLike(name: string) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("workouts")
    .select("type, name, duration_min, intensity, distance_km, notes, workout_sets(exercise, set_no, reps, weight, unit)")
    .eq("user_id", user.id).ilike("name", name).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data;
}

export async function recentWorkoutNames() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("workouts").select("name").eq("user_id", user.id)
    .order("created_at", { ascending: false }).limit(40);
  return [...new Set((data ?? []).map((d) => d.name as string))].slice(0, 8);
}

// ---------- meals ----------
export async function confirmMeal(mealId: string, input: {
  title: string; mealType: string; items: MealItem[]; userEdited: boolean;
}): Promise<Result> {
  try {
    const { supabase, user } = await requireUser();
    const t = totalsOf(input.items);
    const { error: delErr } = await supabase.from("meal_items").delete().eq("meal_id", mealId);
    if (delErr) throw delErr;
    if (input.items.length) {
      const { error } = await supabase.from("meal_items").insert(input.items.map((i) => ({
        user_id: user.id, meal_id: mealId, name: i.name, quantity: i.quantity, unit: i.unit,
        kcal: Math.round(i.kcal), protein_g: i.protein_g, carbs_g: i.carbs_g, fat_g: i.fat_g,
        source: input.userEdited ? "user_edit" : "ai",
      })));
      if (error) throw error;
    }
    const { error } = await supabase.from("meals").update({
      description: input.title, meal_type: input.mealType, status: "confirmed",
      total_kcal: t.kcal, protein_g: t.protein_g, carbs_g: t.carbs_g, fat_g: t.fat_g,
    }).eq("id", mealId);
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}

export async function deleteMeal(id: string): Promise<Result> {
  try {
    const { supabase } = await requireUser();
    const { error } = await supabase.from("meals").delete().eq("id", id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) { return fail(e); }
}
