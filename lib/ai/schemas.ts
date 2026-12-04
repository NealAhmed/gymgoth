import { z } from "zod";
import { MOODS } from "@/lib/types";

export const mealItemSchema = z.object({
  name: z.string().describe("Food name, e.g. 'Scrambled eggs'"),
  quantity: z.number().describe("Numeric amount, e.g. 2"),
  unit: z.string().describe("Unit for quantity: g, ml, piece, slice, cup, tbsp, serving…"),
  kcal: z.number().describe("Calories for this item at this quantity"),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
});
export type MealItem = z.infer<typeof mealItemSchema>;

export const mealEstimateSchema = z.object({
  title: z.string().describe("Short name for the meal, e.g. 'Eggs on toast'"),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  items: z.array(mealItemSchema),
  confidence: z.enum(["low", "medium", "high"]),
  questions: z.array(z.string()).describe("0-3 short clarifying questions that would most improve accuracy (portion sizes, oils, sauces, drinks). Empty if confident."),
  reply: z.string().describe("Short friendly message to the user in the coach's voice summarising the estimate and asking the questions, if any."),
});
export type MealEstimate = z.infer<typeof mealEstimateSchema>;

export const workoutParseSchema = z.object({
  workouts: z.array(z.object({
    type: z.enum(["gym", "run", "walk", "cycle", "swim", "sport", "yoga", "other"]),
    name: z.string(),
    duration_min: z.number().nullable(),
    intensity: z.number().min(1).max(5).describe("1 very easy … 5 max effort; default 3"),
    distance_km: z.number().nullable(),
    notes: z.string().nullable(),
    sets: z.array(z.object({
      exercise: z.string(), reps: z.number().nullable(), weight: z.number().nullable(),
      unit: z.enum(["kg", "lb"]),
    })),
  })),
});
export type WorkoutParse = z.infer<typeof workoutParseSchema>;

export const dailyAdviceSchema = z.object({
  mood: z.enum(MOODS).describe("How the coach feels about the day; picks the avatar face"),
  headline: z.string().describe("One upbeat or honest sentence summarising the day"),
  advice: z.string().describe("Markdown: 3-5 short bullet points — what went well, what to adjust, specific and actionable"),
  tomorrowFocus: z.string().describe("One concrete thing to focus on tomorrow"),
});
export type DailyAdvice = z.infer<typeof dailyAdviceSchema>;

export const weeklyReportSchema = z.object({
  mood: z.enum(MOODS),
  title: z.string(),
  content: z.string().describe("Markdown report: ## Highlights, ## Nutrition, ## Training, ## Weight trend, ## Next week's plan (3 goals)"),
});
export type WeeklyReport = z.infer<typeof weeklyReportSchema>;

export const memoryCompactionSchema = z.object({
  summary: z.string().describe("Updated running summary of ALL conversations so far (old summary + these messages), max ~150 words, third person, most recent context last"),
  add: z.array(z.string()).describe("New permanent facts worth remembering forever, each one short sentence. Empty if nothing qualifies."),
  update: z.array(z.object({ id: z.string(), fact: z.string() })).describe("Existing memories (by id) that these messages corrected or refined"),
  remove: z.array(z.string()).describe("Ids of existing memories that are now wrong or obsolete"),
});
export type MemoryCompaction = z.infer<typeof memoryCompactionSchema>;

export const workoutPlanSchema = z.object({
  title: z.string().describe("Short session name, e.g. 'Push day: chest & shoulders'"),
  focus: z.string().describe("One line on what this session targets and why it fits this week"),
  durationMin: z.number().describe("Estimated total minutes"),
  warmup: z.string().describe("Brief warm-up, one or two lines"),
  exercises: z.array(z.object({
    name: z.string().describe("Exercise name using equipment the user actually has"),
    sets: z.number(),
    reps: z.string().describe("Reps or range, e.g. '8-10' or '12' or '30s'"),
    weight: z.number().nullable().describe("Suggested working weight in the user's unit, or null for bodyweight/unknown"),
    restSec: z.number().nullable(),
    cue: z.string().describe("One short form cue or note"),
  })),
  finisher: z.string().nullable().describe("Optional cardio/conditioning finisher, or null"),
  reply: z.string().describe("Short message in the coach's voice introducing the plan"),
});
export type WorkoutPlan = z.infer<typeof workoutPlanSchema>;
