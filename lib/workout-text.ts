import type { WorkoutParse } from "@/lib/ai/schemas";

const KM_PER_MI = 1.609344;
const CARDIO = new Set(["run", "walk", "cycle"]);

/** A speed in the text, e.g. "3mph", "3.5 mi/h", "6 km/h", "6kph". */
const SPEED = /(\d+(?:\.\d+)?)\s*(mph|mi\/h|miles? per hour|km\/h|kph|kmh|kilomet(?:er|re)s? per hour)\b/gi;
/** A distance in the text, e.g. "3 mi", "2 miles", "5k", "5 km" — but not a speed. */
const DISTANCE = /\d+(?:\.\d+)?\s*(mi|miles?|km|k|kilomet(?:er|re)s?)\b(?!\s*(\/|per\b))/i;

/**
 * The model sometimes reads "3mph" as 3 miles. If the text gives one speed and no distance,
 * work the distance out from speed × time for the single cardio activity, and note the speed.
 */
export function fixSpeedAsDistance(text: string, parsed: WorkoutParse): WorkoutParse {
  const speeds = [...text.matchAll(SPEED)];
  if (speeds.length !== 1 || DISTANCE.test(text.replace(SPEED, ""))) return parsed;
  const cardio = parsed.workouts.filter((w) => CARDIO.has(w.type));
  if (cardio.length !== 1) return parsed;
  const target = cardio[0];
  if (!target.duration_min) return parsed;

  const [label, value, unit] = speeds[0];
  const kmh = Number(value) * (/^(mph|mi|mile)/i.test(unit) ? KM_PER_MI : 1);
  const distance = Math.round(kmh * (target.duration_min / 60) * 100) / 100;
  const speedNote = label.replace(/\s+/g, " ").trim();
  return {
    workouts: parsed.workouts.map((w) => w !== target ? w : {
      ...w,
      distance_km: distance,
      notes: w.notes?.toLowerCase().includes(value) ? w.notes : [w.notes, speedNote].filter(Boolean).join(", "),
    }),
  };
}
