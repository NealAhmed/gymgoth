import { addDays } from "@/lib/dates";

/**
 * A short, deterministic nudge for the top of the workout screen, from the last 7 days of training.
 * (Free: no AI call on every page load.)
 */
export function workoutNudge({ today, dates, goal, name }: {
  today: string; dates: string[]; goal: "lose" | "maintain" | "gain"; name?: string | null;
}): string {
  const days = new Set(dates);
  const n = days.size;
  const hey = name ? `${name}, ` : "";
  if (days.has(today)) return `${hey}you already got one in today. greedy. i respect it — log the next one.`;
  if (n === 0) return `${hey}nothing in the last week, and that's fine. today's the reset. even 20 minutes counts.`;
  if (days.has(addDays(today, -1))) {
    return n >= 3 ? `${n} days this week and you were here yesterday too. that's a habit now. keep it.`
      : "back again after yesterday. good. showing up is the whole trick.";
  }
  const why = goal === "gain" ? "the muscle doesn't build itself" : goal === "lose" ? "every session moves the needle" : "this is how you keep what you've built";
  return n >= 4 ? `${n} sessions in the last 7 days. you're on a run. ${why}.`
    : `${n} ${n === 1 ? "session" : "sessions"} in the last 7 days. let's make it ${n + 1}. ${why}.`;
}
