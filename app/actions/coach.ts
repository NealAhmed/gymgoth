"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { COACH_CHAT } from "@/lib/ai/prompts";
import { personaFor } from "@/lib/ai/persona";
import { compactIfNeeded } from "@/lib/ai/memory";
import { coachTools } from "@/lib/ai/coach-tools";
import { fromKg, toKg } from "@/lib/nutrition";
import { coachReply, type ChatTurn } from "@/lib/ai/tasks";
import { providerConfigured } from "@/lib/ai/models";
import { friendlyAiError } from "@/lib/ai/errors";
import { addDays, dateInTz } from "@/lib/dates";
import { dayTotals, getAvatar, getDayDetail, getGymProfile, getProfile, latestWeightKg, snapshots } from "@/lib/data";

type Reply = { ok: true; reply: string } | { ok: false; error: string };

/** Send a message to the coach and get her reply. Both are saved (chat_messages, context "coach"). */
export async function sendCoachMessage(text: string): Promise<Reply> {
  const message = text.trim().slice(0, 2000);
  if (!message) return { ok: false, error: "Say something first." };
  try {
    const { supabase, user } = await requireUser();
    const profile = await getProfile(supabase, user.id);
    if (!providerConfigured(profile.ai_provider)) return { ok: false, error: `No API key configured for ${profile.ai_provider}.` };
    const today = dateInTz(profile.timezone);

    const [avatar, detail, week, gym, weightKg, { data: past }, { data: recent }] = await Promise.all([
      getAvatar(supabase, user.id),
      getDayDetail(supabase, user.id, today),
      snapshots(supabase, user.id, addDays(today, -6), today),
      getGymProfile(supabase, user.id),
      latestWeightKg(supabase, user.id),
      // Live (not yet compacted) messages; anything older lives in her permanent memory + summary
      supabase.from("chat_messages").select("role, content").eq("user_id", user.id).eq("context", "coach").eq("compacted", false)
        .order("created_at", { ascending: false }).limit(60),
      supabase.from("workouts").select("name, type, duration_min, days!inner(date)").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(8),
    ]);

    // What she "knows" right now. Data is metric; the persona tells her to convert for US-unit users.
    const snapshot = {
      localTime: new Date().toLocaleString("en-US", { timeZone: profile.timezone, weekday: "long", hour: "numeric", minute: "2-digit" }),
      goal: profile.goal, targetWeightKg: profile.target_weight_kg, latestWeightKg: weightKg,
      dailyTargets: { kcal: profile.kcal_target, proteinG: profile.protein_target_g },
      today: {
        totals: dayTotals(detail), locked: !!detail.day?.locked_at,
        meals: detail.meals.map((m) => ({ type: m.meal_type, what: m.description, kcal: m.total_kcal, proteinG: m.protein_g })),
        workouts: detail.workouts.map((w) => ({
          name: w.name, type: w.type, minutes: w.duration_min, distanceKm: w.distance_km, notes: w.notes,
          sets: w.workout_sets.map((s) => ({
            exercise: s.exercise, reps: s.reps,
            [profile.weight_unit]: s.weight == null ? null : Math.round(fromKg(toKg(Number(s.weight), s.unit as "kg" | "lb"), profile.weight_unit) * 10) / 10,
          })),
        })),
        coachAdvice: detail.day?.advice ?? null,
      },
      last7Days: week,
      recentWorkouts: (recent ?? []).map((w) => ({ name: w.name, type: w.type, minutes: w.duration_min, date: (w.days as unknown as { date: string }).date })),
      gym,
    };
    const persona = await personaFor(supabase, user.id, avatar, profile, { withSummary: true });
    const system = `${persona}\n\n${COACH_CHAT}\n\nSnapshot of the user's data (JSON):\n${JSON.stringify(snapshot)}`;
    const history: ChatTurn[] = [...((past ?? []) as ChatTurn[]).reverse(), { role: "user", content: message }];

    const { reply } = await coachReply(profile.ai_provider, system, history, coachTools(supabase, user.id, profile.weight_unit, today));
    // Explicit timestamps: rows from one insert share now(), which would make their order random
    const at = Date.now();
    await supabase.from("chat_messages").insert([
      { user_id: user.id, context: "coach", role: "user", content: message, created_at: new Date(at - 1).toISOString() },
      { user_id: user.id, context: "coach", role: "assistant", content: reply, created_at: new Date(at).toISOString() },
    ]);
    // After the reply is sent: at 30 messages, fold the oldest into long-term memory (user never waits for this)
    after(() => compactIfNeeded(supabase, user.id, profile.ai_provider).catch((e) => console.error("[memory] compaction failed", e)));
    return { ok: true, reply };
  } catch (e) {
    console.error("coach chat failed", e);
    return { ok: false, error: friendlyAiError(e) };
  }
}

/** Wipes the chat transcript and its running summary. Permanent memories stay (forget those on the memory page). */
export async function clearCoachChat(): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireUser();
  const [{ error }] = await Promise.all([
    supabase.from("chat_messages").delete().eq("user_id", user.id).eq("context", "coach"),
    supabase.from("coach_state").delete().eq("user_id", user.id),
  ]);
  revalidatePath("/coach");
  return { ok: !error };
}

/** Removes one permanent memory. */
export async function forgetMemory(id: string): Promise<{ ok: boolean }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("coach_memories").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/coach/memory");
  return { ok: !error };
}