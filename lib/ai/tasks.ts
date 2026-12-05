import "server-only";
import { generateText, Output, stepCountIs, type ModelMessage, type ToolSet, type UserContent } from "ai";
import type { z } from "zod";
import { modelById, modelChain, type Tier } from "./models";
import {
  dailyAdviceSchema, mealEstimateSchema, memoryCompactionSchema, weeklyReportSchema, workoutParseSchema, workoutPlanSchema,
  type MealEstimate,
} from "./schemas";
import { DAILY_ADVICE, MEAL_ESTIMATOR, MEMORY_KEEPER, WEEKLY_REPORT, WORKOUT_PARSER, WORKOUT_PLANNER } from "./prompts";
import type { Provider } from "@/lib/types";

export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface ImageInput { data: Uint8Array; mediaType: string }

const isBusy = (e: unknown) =>
  /503|overloaded|high demand|unavailable|429|resource_exhausted|quota|timeout|aborted/i.test(
    `${(e as Error)?.name ?? ""} ${(e as Error)?.message ?? e}`);

/**
 * Max time for the main model, and for each fallback, before moving down the chain.
 * Quick tasks (parsing, meal estimates) normally answer in a few seconds, so give up on a busy model sooner.
 */
const ATTEMPT_TIMEOUT_MS = { fast: Number(process.env.AI_FAST_TIMEOUT_MS ?? 12_000), smart: Number(process.env.AI_TIMEOUT_MS ?? 25_000) };
const FALLBACK_TIMEOUT_MS = Number(process.env.AI_FALLBACK_TIMEOUT_MS ?? 20_000);

/**
 * Gemini 3.x "thinks" before answering by default, which made a meal estimate take 70s+.
 * Calorie estimates don't need deep reasoning, so keep it minimal (override with GEMINI_THINKING).
 */
const providerOptions = {
  google: { thinkingConfig: { thinkingLevel: (process.env.GEMINI_THINKING ?? "minimal") as "minimal" | "low" | "medium" | "high" } },
};

/**
 * Runs a structured-output call. If the provider is overloaded, rate-limited or too slow,
 * walks down the fallback chain (e.g. gemini-3.5-flash-lite, then gemini-3.1-flash-lite).
 * Returns the output plus the model that actually answered.
 */
async function withFallback<T>(
  provider: Provider, tier: Exclude<Tier, "fallback">, call: (modelId: string, timeoutMs: number) => Promise<T>,
): Promise<{ output: T; modelId: string }> {
  const chain = modelChain(provider, tier);
  let lastError: unknown;
  for (const [i, modelId] of chain.entries()) {
    try {
      return { output: await call(modelId, i === 0 ? ATTEMPT_TIMEOUT_MS[tier] : FALLBACK_TIMEOUT_MS), modelId };
    } catch (e) {
      lastError = e;
      if (!isBusy(e)) throw e;
      console.warn(`[ai] ${modelId} busy/slow${i < chain.length - 1 ? `, trying ${chain[i + 1]}` : ""}`);
    }
  }
  throw lastError;
}

async function structuredWithModel<T>(
  provider: Provider, tier: Exclude<Tier, "fallback">, schema: z.ZodType<T>,
  args: { system: string; prompt?: string; messages?: ModelMessage[] },
): Promise<{ output: T; modelId: string }> {
  return withFallback(provider, tier, async (modelId, timeoutMs) => {
    const common = {
      model: modelById(provider, modelId), maxRetries: 0, output: Output.object({ schema }), system: args.system,
      providerOptions, abortSignal: AbortSignal.timeout(timeoutMs),
    };
    const res = args.messages
      ? await generateText({ ...common, messages: args.messages })
      : await generateText({ ...common, prompt: args.prompt ?? "" });
    return res.output as T;
  });
}

/** Folds a batch of chat messages into the coach's permanent memory + running summary. */
export function compactMemory(provider: Provider, context: unknown) {
  return structured(provider, "smart", memoryCompactionSchema, {
    system: MEMORY_KEEPER,
    prompt: `Here is the memory state and the new messages as JSON:\n${JSON.stringify(context, null, 2)}`,
  });
}

/** Free-form chat with the coach: plain text reply, same fallback chain as everything else. */
/** Chat reply. With `tools`, she can look things up first (up to a few lookups) before answering. */
export async function coachReply(provider: Provider, system: string, history: ChatTurn[], tools?: ToolSet) {
  const { output, modelId } = await withFallback(provider, "fast", async (id, timeoutMs) => {
    const res = await generateText({
      model: modelById(provider, id), maxRetries: 0, system, providerOptions,
      // Lookups add round trips, so allow more time when tools are on
      abortSignal: AbortSignal.timeout(tools ? timeoutMs * 2 : timeoutMs),
      messages: history.map((t) => ({ role: t.role, content: t.content })),
      ...(tools && { tools, stopWhen: stepCountIs(5) }),
    });
    const used = res.steps.flatMap((s) => s.toolCalls.map((c) => c.toolName));
    if (used.length) console.log(`[coach] looked up: ${used.join(", ")}`);
    const text = res.text.trim();
    if (!text) throw new Error("Coach reply was empty");
    return text;
  });
  return { reply: output, model: modelId };
}

const structured = async <T,>(...a: Parameters<typeof structuredWithModel<T>>) => (await structuredWithModel<T>(...a)).output;

/**
 * Estimate (or re-estimate) a meal. `history` is the conversation so far for this meal,
 * `draft` is the current item list (possibly edited by the user).
 */
export async function estimateMeal(opts: {
  provider: Provider; persona: string; message: string;
  image?: ImageInput; history?: ChatTurn[]; draft?: MealEstimate | null; localTime?: string;
  /** The user's recently logged meals, so "same as yesterday" can be copied. */
  recentMeals?: string;
}) {
  const messages: ModelMessage[] = (opts.history ?? []).map((t) => ({ role: t.role, content: t.content }));
  const parts: Exclude<UserContent, string> = [];
  if (opts.image) parts.push({ type: "file", mediaType: opts.image.mediaType, data: opts.image.data });
  parts.push({ type: "text", text: opts.message || "Here's a photo of what I'm eating." });
  messages.push({ role: "user", content: parts });

  const system = [
    opts.persona, MEAL_ESTIMATOR,
    opts.localTime ? `User's local time: ${opts.localTime} (use it to guess mealType).` : "",
    opts.recentMeals ? `The user's logged meals from the last two weeks (dates are relative to the day being logged):
${opts.recentMeals}` : "The user has no other logged meals in the last two weeks.",
    opts.draft ? `Current draft (may include the user's own edits):\n${JSON.stringify(opts.draft.items)}` : "",
  ].filter(Boolean).join("\n\n");

  const { output, modelId } = await structuredWithModel(opts.provider, "fast", mealEstimateSchema, { system, messages });
  return { estimate: output, model: modelId };
}

export function parseWorkouts(provider: Provider, text: string, units: "kg" | "lb" = "kg") {
  const unitNote = units === "lb"
    ? "The user uses US units: weights without a unit are lb; distances without a unit are miles. Always output distance_km in kilometres (1 mi = 1.609 km)."
    : "Weights without a unit are kg; distances are km.";
  return structured(provider, "fast", workoutParseSchema, { system: `${WORKOUT_PARSER}\n${unitNote}`, prompt: text });
}

/** Plan a session for the user's gym setup, goal and recent training. */
export async function planWorkout(provider: Provider, persona: string, context: unknown) {
  const { output, modelId } = await structuredWithModel(provider, "smart", workoutPlanSchema, {
    system: `${persona}\n\n${WORKOUT_PLANNER}`,
    prompt: `Here is the context as JSON:\n${JSON.stringify(context, null, 2)}`,
  });
  return { plan: output, model: modelId };
}

export function dailyAdvice(provider: Provider, persona: string, context: unknown) {
  return structured(provider, "smart", dailyAdviceSchema, {
    system: `${persona}\n\n${DAILY_ADVICE}`,
    prompt: `Here is the day's data as JSON:\n${JSON.stringify(context, null, 2)}`,
  });
}

export function weeklyReport(provider: Provider, persona: string, context: unknown) {
  return structured(provider, "smart", weeklyReportSchema, {
    system: `${persona}\n\n${WEEKLY_REPORT}`,
    prompt: `Here is the week's data as JSON:\n${JSON.stringify(context, null, 2)}`,
  });
}

/** Totals are always computed in code from the items, never trusted from the model. */
export function totalsOf(items: MealEstimate["items"]) {
  const r = (n: number) => Math.round(n * 10) / 10;
  return items.reduce(
    (a, i) => ({
      kcal: Math.round(a.kcal + i.kcal), protein_g: r(a.protein_g + i.protein_g),
      carbs_g: r(a.carbs_g + i.carbs_g), fat_g: r(a.fat_g + i.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}
