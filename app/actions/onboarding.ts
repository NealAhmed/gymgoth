"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { COACH_LOOK, COACH_NAMES } from "@/lib/coach";
import { dateInTz } from "@/lib/dates";
import { bmr, suggestedKcalTarget, suggestedProteinG } from "@/lib/nutrition";

const interviewSchema = z.object({
  coachName: z.enum(COACH_NAMES.map((c) => c.name) as [string, ...string[]]),
  displayName: z.string().trim().min(1).max(40),
  units: z.enum(["kg", "lb"]),
  goal: z.enum(["lose", "maintain", "gain"]),
  weightKg: z.number().min(25).max(350),
  goalWeightKg: z.number().min(25).max(350).nullable().optional(),
  heightCm: z.number().min(100).max(250),
  birthYear: z.number().int().min(1900).max(2020),
  sex: z.enum(["male", "female", "other"]),
  motivation: z.string().trim().max(500).nullable().optional(),
  timezone: z.string().max(64),
});
export type InterviewAnswers = z.infer<typeof interviewSchema>;

type Result = { ok: true } | { ok: false; error: string };

/** Saves the coach's goals interview: profile + targets, today's weight, and the chosen coach. */
export async function saveInterview(input: InterviewAnswers): Promise<Result> {
  const parsed = interviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some answers look off — go back and check them." };
  const a = parsed.data;
  const { supabase, user } = await requireUser();

  const age = new Date().getFullYear() - a.birthYear;
  const proteinBase = a.goal === "lose" && a.goalWeightKg ? Math.min(a.weightKg, a.goalWeightKg) : a.weightKg;
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const { error } = await supabase.from("profiles").update({
    display_name: a.displayName, height_cm: round1(a.heightCm), birth_year: a.birthYear, sex: a.sex, goal: a.goal,
    target_weight_kg: a.goalWeightKg ? round1(a.goalWeightKg) : null,
    kcal_target: suggestedKcalTarget(bmr(a.weightKg, a.heightCm, age, a.sex), a.goal),
    protein_target_g: suggestedProteinG(proteinBase),
    weight_unit: a.units, timezone: a.timezone, motivation: a.motivation || null,
  }).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  await supabase.from("weights").upsert(
    { user_id: user.id, date: dateInTz(a.timezone), weight_kg: Math.round(a.weightKg * 100) / 100, source: "manual" },
    { onConflict: "user_id,date" },
  );

  const coach = COACH_NAMES.find((c) => c.name === a.coachName)!;
  const { error: avErr } = await supabase.from("avatars").upsert({
    user_id: user.id, name: coach.name, description: COACH_LOOK, personality: coach.personality,
    portrait_path: null, moods: {}, candidates: [], status: "ready", error: null, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (avErr) return { ok: false, error: avErr.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function completeOnboarding() {
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("user_id", user.id);
  revalidatePath("/", "layout");
  redirect("/today");
}
