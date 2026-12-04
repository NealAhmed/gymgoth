import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { routeUser } from "@/lib/supabase/route";
import { getAvatar, getOrCreateDay, getProfile } from "@/lib/data";
import { personaFor } from "@/lib/ai/persona";
import { estimateMeal, totalsOf, type ImageInput } from "@/lib/ai/tasks";
import { providerConfigured } from "@/lib/ai/models";
import { mealEstimateSchema, type MealEstimate } from "@/lib/ai/schemas";
import type { Provider } from "@/lib/types";
import { friendlyAiError } from "@/lib/ai/errors";

export const maxDuration = 60;

/**
 * multipart/form-data: date, message, mealId?, draft? (JSON MealEstimate), image? (file)
 * Creates a draft meal on first call; every call returns an updated estimate.
 */
export async function POST(req: Request) {
  const auth = await routeUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const form = await req.formData();
  const date = String(form.get("date"));
  const message = String(form.get("message") ?? "").trim();
  let mealId = (form.get("mealId") as string) || null;
  const draftRaw = form.get("draft") as string | null;
  const draft = draftRaw ? mealEstimateSchema.safeParse(JSON.parse(draftRaw)).data ?? null : null;
  const file = form.get("image") as File | null;

  if (!message && !file) return NextResponse.json({ error: "Describe the meal or add a photo." }, { status: 400 });

  const [profile, avatar] = await Promise.all([getProfile(supabase, user.id), getAvatar(supabase, user.id)]);
  if (!providerConfigured(profile.ai_provider)) {
    return NextResponse.json({ error: `No API key configured for ${profile.ai_provider}.` }, { status: 500 });
  }

  // 1. draft meal row
  if (!mealId) {
    const day = await getOrCreateDay(supabase, user.id, date);
    const { data, error } = await supabase.from("meals")
      .insert({ user_id: user.id, day_id: day.id, status: "draft", description: message.slice(0, 120) || "Photo meal", ai_provider: profile.ai_provider })
      .select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    mealId = data.id as string;
  }

  // 2. photo → storage + bytes for the model
  let image: ImageInput | undefined;
  let photoPath: string | null = null;
  if (file && file.size > 0) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    image = { data: bytes, mediaType: file.type || "image/jpeg" };
    photoPath = `${user.id}/${mealId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("meal-photos").upload(photoPath, bytes, { contentType: image.mediaType });
    if (!error) await supabase.from("meals").update({ photo_path: photoPath }).eq("id", mealId);
  }

  // 3. conversation history for this meal
  const { data: history } = await supabase.from("chat_messages").select("role, content")
    .eq("meal_id", mealId).order("created_at");

  const [persona, recentMeals] = await Promise.all([
    personaFor(supabase, user.id, avatar, profile),
    recentMealsText(supabase, user.id, date, mealId),
  ]);
  const localTime = new Date().toLocaleString("en-US", { timeZone: profile.timezone, weekday: "short", hour: "numeric", minute: "2-digit" });
  const run = (provider: Provider) => estimateMeal({
    provider, persona, message, image, draft, localTime, recentMeals,
    history: (history ?? []) as { role: "user" | "assistant"; content: string }[],
  });

  const other: Provider = profile.ai_provider === "claude" ? "gemini" : "claude";
  const compare = profile.ai_compare && providerConfigured(other);
  const [primary, secondary] = await Promise.allSettled([run(profile.ai_provider), compare ? run(other) : Promise.resolve(null)]);

  if (primary.status === "rejected") {
    console.error("meal estimate failed", primary.reason);
    return NextResponse.json({ mealId, error: friendlyAiError(primary.reason) }, { status: 502 });
  }
  const { estimate, model } = primary.value as { estimate: MealEstimate; model: string };

  // 4. remember the exchange
  // Explicit timestamps: rows from one insert share now(), which would make their order random
  const at = Date.now();
  await supabase.from("chat_messages").insert([
    { user_id: user.id, meal_id: mealId, context: "meal", role: "user", content: message || "(photo)", attachments: photoPath ? [photoPath] : [], created_at: new Date(at - 1).toISOString() },
    { user_id: user.id, meal_id: mealId, context: "meal", role: "assistant", content: `${estimate.reply}\n\nItems: ${JSON.stringify(estimate.items)}`, created_at: new Date(at).toISOString() },
  ]);

  return NextResponse.json({
    mealId, estimate, totals: totalsOf(estimate.items),
    provider: profile.ai_provider, model,
    compare: secondary.status === "fulfilled" && secondary.value
      ? { provider: other, model: secondary.value.model, estimate: secondary.value.estimate, totals: totalsOf(secondary.value.estimate.items) }
      : null,
  });
}

const LOOKBACK_DAYS = 14;

/**
 * The user's confirmed meals from the last two weeks (up to the day being logged), with their items,
 * so "same as yesterday's lunch" can be copied instead of guessed.
 */
async function recentMealsText(supabase: SupabaseClient, userId: string, date: string, excludeMealId: string | null): Promise<string> {
  const from = new Date(`${date}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - LOOKBACK_DAYS);
  const { data } = await supabase.from("meals")
    .select("id, meal_type, description, total_kcal, created_at, days!inner(date), meal_items(name, quantity, unit, kcal, protein_g, carbs_g, fat_g)")
    .eq("user_id", userId).eq("status", "confirmed")
    .gte("days.date", from.toISOString().slice(0, 10)).lte("days.date", date)
    .order("created_at", { ascending: false }).limit(40);
  const meals = (data ?? []).filter((m) => m.id !== excludeMealId);
  if (!meals.length) return "";
  const target = Date.parse(`${date}T00:00:00Z`);
  return meals.map((m) => {
    const d = (Array.isArray(m.days) ? m.days[0] : m.days) as { date: string };
    const ago = Math.round((target - Date.parse(`${d.date}T00:00:00Z`)) / 86_400_000);
    const when = ago === 0 ? "same day" : ago === 1 ? "the day before" : `${ago} days before`;
    const items = (m.meal_items ?? []).map((i) =>
      `  - ${i.name}${i.quantity != null ? ` (${i.quantity}${i.unit ? ` ${i.unit}` : ""})` : ""}: ${i.kcal} kcal, P${i.protein_g} C${i.carbs_g} F${i.fat_g}`).join("\n");
    return `${d.date} (${when}) ${m.meal_type}: ${m.description ?? ""} — ${m.total_kcal} kcal\n${items}`;
  }).join("\n");
}
