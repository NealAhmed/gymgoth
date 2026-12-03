export type Sex = "male" | "female" | "other";
export type Goal = "lose" | "maintain" | "gain";

export const KG_PER_LB = 0.45359237;
export const toKg = (v: number, unit: "kg" | "lb") => (unit === "lb" ? v * KG_PER_LB : v);
export const fromKg = (kg: number, unit: "kg" | "lb") => (unit === "lb" ? kg / KG_PER_LB : kg);

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function bmr(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const adj = sex === "male" ? 5 : sex === "female" ? -161 : -78; // "other": midpoint
  return Math.round(base + adj);
}

/** Suggested daily intake target. Activity factor 1.4 ≈ lightly active (exercise is logged separately). */
export function suggestedKcalTarget(bmrKcal: number, goal: Goal, activity = 1.4): number {
  const tdee = bmrKcal * activity;
  const delta = goal === "lose" ? -500 : goal === "gain" ? 300 : 0;
  return Math.round((tdee + delta) / 10) * 10;
}

/** ~1.8 g protein per kg body weight is a common target for active people. */
export const suggestedProteinG = (weightKg: number) => Math.round(weightKg * 1.8);

// MET values (Compendium of Physical Activities, rounded) at moderate intensity
const MET: Record<string, number> = {
  gym: 5, run: 9.8, walk: 3.5, cycle: 7.5, swim: 7, sport: 7, yoga: 3, other: 4.5,
};

/** Rough kcal burned. intensity 1-5 scales the MET by 0.7–1.3. */
export function estimateBurn(type: string, minutes: number, intensity: number, weightKg: number): number {
  const met = (MET[type] ?? MET.other) * (0.7 + 0.15 * (Math.min(5, Math.max(1, intensity)) - 1));
  return Math.round((met * 3.5 * weightKg) / 200 * minutes);
}

export interface MacroTotals { kcal: number; protein: number; carbs: number; fat: number }

export function sumMacros(rows: { kcal: number; protein_g: number; carbs_g: number; fat_g: number }[]): MacroTotals {
  return rows.reduce(
    (a, r) => ({
      kcal: a.kcal + Number(r.kcal), protein: a.protein + Number(r.protein_g),
      carbs: a.carbs + Number(r.carbs_g), fat: a.fat + Number(r.fat_g),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/** Trailing moving average over a date-sorted series (window counts entries, not days). */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 10) / 10;
  });
}

export interface DaySnapshot {
  date: string;
  kcal: number; protein: number;
  workouts: number; workoutMinutes: number; kcalBurned: number;
  weightKg: number | null;
  locked: boolean;
}

export interface WeekStats {
  daysLogged: number; daysLocked: number;
  avgKcal: number | null; kcalTarget: number | null; daysWithinTarget: number;
  avgProtein: number | null;
  workouts: number; workoutMinutes: number; kcalBurned: number;
  weightStart: number | null; weightEnd: number | null; weightChange: number | null;
}

export function weekStats(days: DaySnapshot[], kcalTarget: number | null): WeekStats {
  const logged = days.filter((d) => d.kcal > 0);
  const weights = days.filter((d) => d.weightKg != null).map((d) => d.weightKg as number);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const ws = weights.length ? weights[0] : null;
  const we = weights.length ? weights[weights.length - 1] : null;
  return {
    daysLogged: logged.length,
    daysLocked: days.filter((d) => d.locked).length,
    avgKcal: avg(logged.map((d) => d.kcal)),
    kcalTarget,
    daysWithinTarget: kcalTarget ? logged.filter((d) => Math.abs(d.kcal - kcalTarget) <= kcalTarget * 0.1).length : 0,
    avgProtein: avg(logged.map((d) => d.protein)),
    workouts: days.reduce((a, d) => a + d.workouts, 0),
    workoutMinutes: days.reduce((a, d) => a + d.workoutMinutes, 0),
    kcalBurned: days.reduce((a, d) => a + d.kcalBurned, 0),
    weightStart: ws, weightEnd: we,
    weightChange: ws != null && we != null ? Math.round((we - ws) * 10) / 10 : null,
  };
}
