"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { addDays } from "@/lib/dates";
import { getAvatar, getGymProfile, getProfile, latestWeightKg } from "@/lib/data";
import { personaFor } from "@/lib/ai/persona";
import { planWorkout } from "@/lib/ai/tasks";
import { friendlyAiError } from "@/lib/ai/errors";
import type { WorkoutPlan } from "@/lib/ai/schemas";
import { fromKg, toKg } from "@/lib/nutrition";

const gymSchema = z.object({
  setting: z.enum(["commercial", "home", "hotel", "bodyweight"]),
  equipment: z.array(z.string().max(60)).max(30),
  days_per_week: z.number().int().min(1).max(7).nullable(),
  session_min: z.number().int().min(10).max(240).nullable(),
  experience: z.enum(["beginner", "intermediate", "advanced"]).nullable(),
  limitations: z.string().trim().max(500).nullable(),
  preferences: z.string().trim().max(500).nullable(),
});
export type GymInput = z.infer<typeof gymSchema>;

export async function saveGymProfile(input: GymInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = gymSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some answers look off — go back and check them." };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("gym_profiles").upsert(
    { user_id: user.id, ...parsed.data, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export type PlanResult = { ok: true; plan: WorkoutPlan; model: string } | { ok: false; error: string };

/** The coach plans today's session from the gym profile, goal and the last 7 days of training. */
export async function planWorkoutFor(date: string, request: string): Promise<PlanResult> {
  try {
    const { supabase, user } = await requireUser();
    const [profile, avatar, gym, weightKg] = await Promise.all([
      getProfile(supabase, user.id), getAvatar(supabase, user.id), getGymProfile(supabase, user.id), latestWeightKg(supabase, user.id),
    ]);
    if (!gym) return { ok: false, error: "Tell your coach about your gym first." };
    const unit = profile.weight_unit;

    const { data: recent } = await supabase.from("workouts")
      .select("type, name, duration_min, intensity, created_at, days!inner(date), workout_sets(exercise, set_no, reps, weight, unit)")
      .eq("user_id", user.id).gte("days.date", addDays(date, -7)).lte("days.date", date)
      .order("created_at", { ascending: false }).limit(20);

    const context = {
      today: date, unit, request: request.trim() || null,
      goal: profile.goal, sex: profile.sex,
      bodyWeight: weightKg ? Math.round(fromKg(weightKg, unit)) : null,
      gym,
      recentWorkouts: (recent ?? []).map((w) => ({
        date: (w.days as unknown as { date: string }).date, type: w.type, name: w.name, minutes: w.duration_min,
        sets: (w.workout_sets ?? []).map((s) => ({
          exercise: s.exercise, reps: s.reps,
          weight: s.weight == null ? null : Math.round(fromKg(toKg(Number(s.weight), s.unit as "kg" | "lb"), unit)),
        })),
      })),
    };
    const { plan, model } = await planWorkout(profile.ai_provider, await personaFor(supabase, user.id, avatar, profile), context);
    await supabase.from("workout_plans").upsert(
      { user_id: user.id, date, request: request.trim() || null, plan, model }, { onConflict: "user_id,date" });
    return { ok: true, plan, model };
  } catch (e) {
    return { ok: false, error: friendlyAiError(e) };
  }
}

/** Clears the coach's saved suggestion for a day. */
export async function clearWorkoutPlan(date: string): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("workout_plans").delete().eq("user_id", user.id).eq("date", date);
  return { ok: !error };
}
