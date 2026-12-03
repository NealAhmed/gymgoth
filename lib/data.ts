import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/dates";
import { sumMacros, type DaySnapshot } from "@/lib/nutrition";
import { signedUrls } from "@/lib/storage";
import { DEFAULT_PORTRAIT } from "@/lib/coach";
import type { Avatar, Mood, Profile } from "@/lib/types";

export async function getProfile(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("profiles").select("*").eq("user_id", userId).single();
  return data as Profile;
}

export async function getAvatar(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("avatars").select("*").eq("user_id", userId).maybeSingle();
  return data as Avatar | null;
}

/** Signed URLs for the portrait and each mood face. Falls back to the bundled Gym Goth portrait. */
export async function avatarImages(supabase: SupabaseClient, avatar: Avatar | null) {
  if (!avatar) return { portrait: DEFAULT_PORTRAIT as string | null, moods: {} as Partial<Record<Mood, string>> };
  const urls = await signedUrls(supabase, "avatars", [avatar.portrait_path, ...Object.values(avatar.moods)]);
  const moods = Object.fromEntries(
    Object.entries(avatar.moods).map(([m, p]) => [m, p ? urls[p] : undefined]),
  ) as Partial<Record<Mood, string>>;
  return { portrait: (avatar.portrait_path ? urls[avatar.portrait_path] : null) ?? DEFAULT_PORTRAIT, moods };
}

export async function getOrCreateDay(supabase: SupabaseClient, userId: string, date: string) {
  const { data: existing } = await supabase.from("days").select("*").eq("user_id", userId).eq("date", date).maybeSingle();
  if (existing) return existing;
  const { data, error } = await supabase.from("days")
    .upsert({ user_id: userId, date }, { onConflict: "user_id,date" }).select("*").single();
  if (error) throw error;
  return data;
}

export interface DayDetail {
  day: { id: string; date: string; locked_at: string | null; advice: string | null; mood: Mood | null; summary: unknown } | null;
  meals: {
    id: string; meal_type: string; description: string | null; photo_path: string | null;
    total_kcal: number; protein_g: number; carbs_g: number; fat_g: number; status: string;
    meal_items: { name: string; quantity: number | null; unit: string | null; kcal: number }[];
  }[];
  workouts: {
    id: string; type: string; name: string; duration_min: number | null; intensity: number | null;
    distance_km: number | null; est_kcal_burned: number | null; notes: string | null;
    workout_sets: { exercise: string; set_no: number; reps: number | null; weight: number | null; unit: string }[];
  }[];
  weight: { weight_kg: number; body_fat_pct: number | null } | null;
}

export async function getDayDetail(supabase: SupabaseClient, userId: string, date: string): Promise<DayDetail> {
  const { data: day } = await supabase.from("days").select("*").eq("user_id", userId).eq("date", date).maybeSingle();
  const [{ data: meals }, { data: workouts }, { data: weight }] = await Promise.all([
    day ? supabase.from("meals").select("*, meal_items(name, quantity, unit, kcal)").eq("day_id", day.id)
      .eq("status", "confirmed").order("created_at") : Promise.resolve({ data: [] }),
    day ? supabase.from("workouts").select("*, workout_sets(exercise, set_no, reps, weight, unit)").eq("day_id", day.id)
      .order("created_at") : Promise.resolve({ data: [] }),
    supabase.from("weights").select("weight_kg, body_fat_pct").eq("user_id", userId).eq("date", date).maybeSingle(),
  ]);
  return { day, meals: (meals ?? []) as DayDetail["meals"], workouts: (workouts ?? []) as DayDetail["workouts"], weight };
}

export function dayTotals(d: DayDetail) {
  const m = sumMacros(d.meals.map((x) => ({ kcal: x.total_kcal, protein_g: x.protein_g, carbs_g: x.carbs_g, fat_g: x.fat_g })));
  return {
    ...m,
    workouts: d.workouts.length,
    workoutMinutes: d.workouts.reduce((a, w) => a + (w.duration_min ?? 0), 0),
    kcalBurned: d.workouts.reduce((a, w) => a + (w.est_kcal_burned ?? 0), 0),
  };
}

/** Compact per-day snapshots for a date range (inclusive). Works with any client (user or admin). */
export async function snapshots(supabase: SupabaseClient, userId: string, from: string, to: string): Promise<DaySnapshot[]> {
  const [{ data: days }, { data: weights }] = await Promise.all([
    supabase.from("days")
      .select("id, date, locked_at, meals(total_kcal, protein_g, status), workouts(duration_min, est_kcal_burned)")
      .eq("user_id", userId).gte("date", from).lte("date", to),
    supabase.from("weights").select("date, weight_kg").eq("user_id", userId).gte("date", from).lte("date", to),
  ]);
  const byDate = new Map((days ?? []).map((d) => [d.date as string, d]));
  const wByDate = new Map((weights ?? []).map((w) => [w.date as string, Number(w.weight_kg)]));
  const out: DaySnapshot[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const d = byDate.get(date) as
      | { locked_at: string | null; meals: { total_kcal: number; protein_g: number; status: string }[];
          workouts: { duration_min: number | null; est_kcal_burned: number | null }[] }
      | undefined;
    const meals = (d?.meals ?? []).filter((m) => m.status === "confirmed");
    out.push({
      date,
      kcal: meals.reduce((a, m) => a + Number(m.total_kcal), 0),
      protein: Math.round(meals.reduce((a, m) => a + Number(m.protein_g), 0)),
      workouts: d?.workouts.length ?? 0,
      workoutMinutes: (d?.workouts ?? []).reduce((a, w) => a + (w.duration_min ?? 0), 0),
      kcalBurned: (d?.workouts ?? []).reduce((a, w) => a + (w.est_kcal_burned ?? 0), 0),
      weightKg: wByDate.get(date) ?? null,
      locked: !!d?.locked_at,
    });
  }
  return out;
}

export async function latestWeightKg(supabase: SupabaseClient, userId: string): Promise<number | null> {
  const { data } = await supabase.from("weights").select("weight_kg").eq("user_id", userId)
    .order("date", { ascending: false }).limit(1).maybeSingle();
  return data ? Number(data.weight_kg) : null;
}

export interface GymProfile {
  setting: "commercial" | "home" | "hotel" | "bodyweight";
  equipment: string[];
  days_per_week: number | null;
  session_min: number | null;
  experience: "beginner" | "intermediate" | "advanced" | null;
  limitations: string | null;
  preferences: string | null;
}

export async function getGymProfile(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("gym_profiles")
    .select("setting, equipment, days_per_week, session_min, experience, limitations, preferences")
    .eq("user_id", userId).maybeSingle();
  return data as GymProfile | null;
}
