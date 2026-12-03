/** Turns provider errors into something a person can act on. */
export function friendlyAiError(e: unknown): string {
  const raw = e instanceof Error ? `${e.message} ${String((e as { cause?: unknown }).cause ?? "")}` : String(e);
  const s = raw.toLowerCase();
  if (s.includes("429") || s.includes("quota") || s.includes("rate limit") || s.includes("resource_exhausted")) {
    return "The free AI quota is used up for now — wait a minute (or until tomorrow for the daily limit) and try again.";
  }
  if (s.includes("api key") || s.includes("401") || s.includes("403") || s.includes("permission")) {
    return "The AI key was rejected — check GEMINI_API_KEY / ANTHROPIC_API_KEY in .env.local.";
  }
  if (s.includes("overloaded") || s.includes("503") || s.includes("unavailable") || s.includes("high demand") || s.includes("timeout") || s.includes("aborted")) {
    return "Gemini is overloaded right now (a Google-side spike) — try again in a minute.";
  }
  return e instanceof Error ? e.message : "Something went wrong";
}
