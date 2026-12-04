import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { personaFor } from "@/lib/ai/persona";
import { weeklyReport } from "@/lib/ai/tasks";
import { addDays } from "@/lib/dates";
import { getAvatar, getProfile, snapshots } from "@/lib/data";
import { weekStats } from "@/lib/nutrition";

/**
 * Builds and stores the report for the Monday–Sunday week starting `weekStart`.
 * Used by both the Monday cron (admin client) and the manual "generate now" button (user client).
 */
export async function buildWeeklyReport(supabase: SupabaseClient, userId: string, weekStart: string) {
  const weekEnd = addDays(weekStart, 6);
  const [profile, avatar, days, prevDays, { data: advice }] = await Promise.all([
    getProfile(supabase, userId),
    getAvatar(supabase, userId),
    snapshots(supabase, userId, weekStart, weekEnd),
    snapshots(supabase, userId, addDays(weekStart, -7), addDays(weekStart, -1)),
    supabase.from("days").select("date, mood, advice").eq("user_id", userId)
      .gte("date", weekStart).lte("date", weekEnd).not("advice", "is", null),
  ]);

  const stats = weekStats(days, profile.kcal_target);
  const previous = weekStats(prevDays, profile.kcal_target);
  const context = {
    week: { start: weekStart, end: weekEnd },
    profile: { goal: profile.goal, kcalTarget: profile.kcal_target, proteinTarget: profile.protein_target_g, targetWeightKg: profile.target_weight_kg },
    stats, previousWeek: previous, days,
    dailyCoachNotes: (advice ?? []).map((a) => ({ date: a.date, mood: a.mood, advice: a.advice })),
  };

  const report = await weeklyReport(profile.ai_provider, await personaFor(supabase, userId, avatar, profile), context);
  const { data, error } = await supabase.from("weekly_reports").upsert({
    user_id: userId, week_start: weekStart,
    content: `# ${report.title}\n\n${report.content}`, stats, mood: report.mood, seen_at: null,
  }, { onConflict: "user_id,week_start" }).select("id").single();
  if (error) throw error;
  return data;
}
