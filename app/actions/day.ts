"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { personaFor } from "@/lib/ai/persona";
import { dailyAdvice } from "@/lib/ai/tasks";
import { addDays, dateInTz, mondayOf } from "@/lib/dates";
import { dayTotals, getAvatar, getDayDetail, getOrCreateDay, getProfile, snapshots } from "@/lib/data";
import { movingAverage } from "@/lib/nutrition";
import { buildWeeklyReport } from "@/lib/reports";
import { friendlyAiError } from "@/lib/ai/errors";

/** Unlocks a day so its meals, workouts and weight can be edited again. The old advice stays until it's re-locked. */
export async function unlockDay(date: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase.from("days").update({ locked_at: null }).eq("user_id", user.id).eq("date", date);
    if (error) throw error;
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendlyAiError(e) };
  }
}

/** Locks the day and gets the coach's advice. On an already-locked day it just re-runs the advice. */
export async function lockDay(date: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireUser();
    const profile = await getProfile(supabase, user.id);
    if (date > dateInTz(profile.timezone)) return { ok: false, error: "You can't lock a future day." };

    const day = await getOrCreateDay(supabase, user.id, date);
    const wasLocked = !!day.locked_at;

    const [detail, avatar, week] = await Promise.all([
      getDayDetail(supabase, user.id, date),
      getAvatar(supabase, user.id),
      snapshots(supabase, user.id, addDays(date, -6), date),
    ]);
    const totals = dayTotals(detail);
    const weightSeries = week.filter((d) => d.weightKg != null).map((d) => d.weightKg as number);

    const context = {
      date,
      targets: { kcal: profile.kcal_target, proteinG: profile.protein_target_g, goal: profile.goal, targetWeightKg: profile.target_weight_kg },
      totals,
      meals: detail.meals.map((m) => ({ type: m.meal_type, title: m.description, kcal: m.total_kcal, protein: m.protein_g, items: m.meal_items.map((i) => i.name) })),
      workouts: detail.workouts.map((w) => ({ type: w.type, name: w.name, minutes: w.duration_min, intensity: w.intensity, sets: w.workout_sets.length, kcalBurned: w.est_kcal_burned })),
      weightKg: detail.weight?.weight_kg ?? null,
      weight7dAvg: weightSeries.length ? movingAverage(weightSeries).at(-1) : null,
      last7Days: week,
      missing: [
        !detail.meals.length && "no meals logged",
        !detail.weight && "no weight logged",
        !detail.workouts.length && "no exercise logged (may be a rest day)",
      ].filter(Boolean),
    };

    // Lock first so nothing can change underneath the advice; unlock again if the AI call fails.
    const lockedAt = day.locked_at ?? new Date().toISOString();
    const { error: lockErr } = await supabase.from("days").update({ locked_at: lockedAt, summary: { totals } }).eq("id", day.id);
    if (lockErr) throw lockErr;
    try {
      const advice = await dailyAdvice(profile.ai_provider, await personaFor(supabase, user.id, avatar, profile), context);
      await supabase.from("days").update({
        advice: `**${advice.headline}**\n\n${advice.advice}\n\n**Tomorrow:** ${advice.tomorrowFocus}`,
        mood: advice.mood,
      }).eq("id", day.id);
    } catch (e) {
      if (!wasLocked) await supabase.from("days").update({ locked_at: null }).eq("id", day.id);
      throw e;
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendlyAiError(e) };
  }
}

/** Generate (or regenerate) last week's report on demand. */
export async function generateReportNow(): Promise<{ ok: true; weekStart: string } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireUser();
    const profile = await getProfile(supabase, user.id);
    const weekStart = addDays(mondayOf(dateInTz(profile.timezone)), -7);
    await buildWeeklyReport(supabase, user.id, weekStart);
    revalidatePath("/", "layout");
    return { ok: true, weekStart };
  } catch (e) {
    return { ok: false, error: friendlyAiError(e) };
  }
}

export async function markReportSeen(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("weekly_reports").update({ seen_at: new Date().toISOString() }).eq("id", id).is("seen_at", null);
}
