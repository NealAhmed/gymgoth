import "server-only";
import { tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/dates";
import { fromKg, toKg } from "@/lib/nutrition";
import type { Units } from "@/lib/units";

const MAX_RANGE_DAYS = 120;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
const range = z.object({ from: date, to: date });

/** Clamp a requested range to at most MAX_RANGE_DAYS, ending at `to` (and never after today). */
function clamp({ from, to }: { from: string; to: string }, today: string) {
  const end = to > today ? today : to;
  const earliest = addDays(end, -(MAX_RANGE_DAYS - 1));
  return { from: from < earliest ? earliest : from, to: end };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Read-only lookups the coach can call mid-conversation, so she can answer about any of the
 * user's data instead of only what's in her snapshot. Every query goes through the user's own
 * Supabase session, so row-level security limits it to their rows.
 */
export function coachTools(supabase: SupabaseClient, userId: string, unit: Units, today: string) {
  const w = (kg: number | string | null) => (kg == null ? null : r1(fromKg(Number(kg), unit)));
  return {
    getWorkouts: tool({
      description: "The user's logged workouts between two dates, with every set (exercise, reps, weight), cardio distance, minutes, effort and notes.",
      inputSchema: range,
      execute: async (args) => {
        const { from, to } = clamp(args, today);
        const { data, error } = await supabase.from("workouts")
          .select("type, name, duration_min, intensity, distance_km, notes, est_kcal_burned, created_at, days!inner(date), workout_sets(exercise, set_no, reps, weight, unit)")
          .eq("user_id", userId).gte("days.date", from).lte("days.date", to).order("created_at").limit(200);
        if (error) return { error: error.message };
        return {
          from, to, weightUnit: unit,
          workouts: (data ?? []).map((x) => ({
            date: (x.days as unknown as { date: string }).date, type: x.type, name: x.name, minutes: x.duration_min,
            effort: x.intensity, distanceKm: x.distance_km, notes: x.notes, kcalBurned: x.est_kcal_burned,
            sets: (x.workout_sets ?? []).sort((a, b) => a.set_no - b.set_no).map((s) => ({
              exercise: s.exercise, reps: s.reps,
              weight: s.weight == null ? null : r1(fromKg(toKg(Number(s.weight), s.unit as Units), unit)),
            })),
          })),
        };
      },
    }),

    getMeals: tool({
      description: "The user's confirmed meals between two dates, with each food item and its calories and macros.",
      inputSchema: range,
      execute: async (args) => {
        const { from, to } = clamp(args, today);
        const { data, error } = await supabase.from("meals")
          .select("meal_type, description, total_kcal, protein_g, carbs_g, fat_g, created_at, days!inner(date), meal_items(name, quantity, unit, kcal, protein_g)")
          .eq("user_id", userId).eq("status", "confirmed").gte("days.date", from).lte("days.date", to).order("created_at").limit(300);
        if (error) return { error: error.message };
        return {
          from, to,
          meals: (data ?? []).map((m) => ({
            date: (m.days as unknown as { date: string }).date, type: m.meal_type, what: m.description,
            kcal: m.total_kcal, proteinG: m.protein_g, carbsG: m.carbs_g, fatG: m.fat_g,
            items: (m.meal_items ?? []).map((i) => `${i.name}${i.quantity != null ? ` (${i.quantity}${i.unit ? ` ${i.unit}` : ""})` : ""}: ${i.kcal} kcal, ${i.protein_g} g protein`),
          })),
        };
      },
    }),

    getWeights: tool({
      description: "The user's logged body weights (and body fat % if any) between two dates.",
      inputSchema: range,
      execute: async (args) => {
        const { from, to } = clamp(args, today);
        const { data, error } = await supabase.from("weights").select("date, weight_kg, body_fat_pct")
          .eq("user_id", userId).gte("date", from).lte("date", to).order("date");
        if (error) return { error: error.message };
        return { from, to, unit, weights: (data ?? []).map((x) => ({ date: x.date, weight: w(x.weight_kg), bodyFatPct: x.body_fat_pct })) };
      },
    }),

    getDayReviews: tool({
      description: "For each day between two dates: whether it was locked, and the advice and mood you (the coach) gave when it was locked.",
      inputSchema: range,
      execute: async (args) => {
        const { from, to } = clamp(args, today);
        const { data, error } = await supabase.from("days").select("date, locked_at, advice, mood")
          .eq("user_id", userId).gte("date", from).lte("date", to).order("date");
        if (error) return { error: error.message };
        return { from, to, days: (data ?? []).map((d) => ({ date: d.date, locked: !!d.locked_at, mood: d.mood, advice: d.advice })) };
      },
    }),

    getWeeklyReports: tool({
      description: "The most recent Monday weekly reports you wrote for the user (newest first).",
      inputSchema: z.object({ limit: z.number().int().min(1).max(8).default(2) }),
      execute: async ({ limit }) => {
        const { data, error } = await supabase.from("weekly_reports").select("week_start, content, mood")
          .eq("user_id", userId).order("week_start", { ascending: false }).limit(limit);
        if (error) return { error: error.message };
        return { reports: data ?? [] };
      },
    }),

    getWorkoutPlans: tool({
      description: "Workout plans you suggested on the Workout tab between two dates, with what the user asked for.",
      inputSchema: range,
      execute: async (args) => {
        const { from, to } = clamp(args, today);
        const { data, error } = await supabase.from("workout_plans").select("date, request, plan")
          .eq("user_id", userId).gte("date", from).lte("date", to).order("date");
        if (error) return { error: error.message };
        return { from, to, weightUnit: unit, plans: data ?? [] };
      },
    }),

    getProfile: tool({
      description: "The user's full profile and gym setup: name, height, birth year, sex, goal, target weight, calorie/protein targets, units, timezone, motivation, gym equipment, schedule, experience, injuries/limitations and preferences.",
      inputSchema: z.object({}),
      execute: async () => {
        const [{ data: p }, { data: gym }] = await Promise.all([
          supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
          supabase.from("gym_profiles").select("*").eq("user_id", userId).maybeSingle(),
        ]);
        if (!p) return { error: "No profile." };
        const { ai_provider: _a, ai_compare: _c, user_id: _u, ...profile } = p;
        void _a; void _c; void _u;
        return { profile: { ...profile, target_weight: w(p.target_weight_kg), target_weight_kg: undefined, weightUnit: unit }, gym };
      },
    }),

    searchPastChats: tool({
      description: "Search everything the user has ever said to you in this chat (including old conversations that are now only in your memory summary). Use it when they reference something you discussed before and you need the details.",
      inputSchema: z.object({ query: z.string().min(2).max(60).describe("A word or short phrase to look for") }),
      execute: async ({ query }) => {
        const { data, error } = await supabase.from("chat_messages").select("role, content, created_at")
          .eq("user_id", userId).eq("context", "coach").ilike("content", `%${query.replace(/[%_\\]/g, "")}%`)
          .order("created_at", { ascending: false }).limit(10);
        if (error) return { error: error.message };
        return { matches: (data ?? []).map((m) => ({ when: m.created_at, who: m.role === "user" ? "user" : "you", text: m.content.slice(0, 500) })) };
      },
    }),
  };
}
