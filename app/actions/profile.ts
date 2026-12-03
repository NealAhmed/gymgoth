"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { dateInTz } from "@/lib/dates";
import { ftInToCm } from "@/lib/units";
import { bmr, suggestedKcalTarget, suggestedProteinG, toKg, type Goal, type Sex } from "@/lib/nutrition";

const num = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Number(v));

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await requireUser();
  const unit = (formData.get("weight_unit") as "kg" | "lb") ?? "kg";
  const sex = formData.get("sex") as Sex;
  const goal = formData.get("goal") as Goal;
  const ft = num(formData.get("height_ft"));
  const height = ft != null ? ftInToCm(ft, num(formData.get("height_in")) ?? 0) : num(formData.get("height_cm"));
  const birthYear = num(formData.get("birth_year"));
  const currentWeight = num(formData.get("current_weight"));
  const targetWeight = num(formData.get("target_weight"));
  const timezone = (formData.get("timezone") as string) || "UTC";
  let kcal = num(formData.get("kcal_target"));
  let protein = num(formData.get("protein_target_g"));

  const weightKg = currentWeight ? toKg(currentWeight, unit) : null;
  if (weightKg && height && birthYear && sex) {
    const age = new Date().getFullYear() - birthYear;
    kcal ??= suggestedKcalTarget(bmr(weightKg, height, age, sex), goal);
    protein ??= suggestedProteinG(weightKg);
  }

  const onboarding = formData.get("onboarding") === "1";
  const { error } = await supabase.from("profiles").update({
    display_name: formData.get("display_name") || null,
    height_cm: height, birth_year: birthYear, sex, goal,
    target_weight_kg: targetWeight ? toKg(targetWeight, unit) : null,
    kcal_target: kcal, protein_target_g: protein, weight_unit: unit, timezone,
    ...(formData.get("ai_provider") ? { ai_provider: formData.get("ai_provider") } : {}),
    ai_compare: formData.get("ai_compare") === "on",
    ...(formData.has("motivation") ? { motivation: (formData.get("motivation") as string).trim() || null } : {}),
  }).eq("user_id", user.id);
  if (error) throw new Error(error.message);

  // Record today's weight from onboarding if given (ignore if the day is already locked)
  if (onboarding && weightKg) {
    await supabase.from("weights").upsert(
      { user_id: user.id, date: dateInTz(timezone), weight_kg: weightKg },
      { onConflict: "user_id,date" },
    );
  }
  revalidatePath("/", "layout");
  if (onboarding) redirect("/onboarding/gym");
}

export async function finishOnboarding() {
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("user_id", user.id);
  redirect("/today");
}

export async function signOut() {
  const { supabase } = await requireUser();
  await supabase.auth.signOut();
  redirect("/login");
}
