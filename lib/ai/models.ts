import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { Provider } from "@/lib/types";

const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});

/**
 * "fast" = everyday chat + meal estimates, "smart" = daily advice and weekly report.
 * Override any of these in .env without touching code.
 */
const MODEL_IDS = {
  claude: {
    fast: process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5",
    smart: process.env.CLAUDE_SMART_MODEL ?? "claude-opus-5-5",
    fallback: process.env.CLAUDE_FALLBACK_MODEL ?? "claude-haiku-5-5",
  },
  gemini: {
    // Pinned stable IDs (Google recommends pinning over the "-latest" aliases).
    fast: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
    // Flash for both tiers: Pro models have little or no free-tier quota. Set GEMINI_SMART_MODEL to upgrade later.
    smart: process.env.GEMINI_SMART_MODEL ?? "gemini-3.5-flash",
    // Tried in order when the main model is overloaded (503), rate-limited or too slow.
    // Comma-separated in .env. The older 3.1 Lite stays responsive during 3.5 demand spikes.
    fallback: process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash-lite,gemini-3.1-flash-lite",
  },
} as const;

export type Tier = "fast" | "smart" | "fallback";

export function getModel(provider: Provider, tier: Tier = "fast") {
  return modelById(provider, MODEL_IDS[provider][tier].split(",")[0].trim());
}

export function modelById(provider: Provider, id: string) {
  return provider === "claude" ? anthropic(id) : google(id);
}

/** The full chain to try for a tier: main model, then each fallback. */
export function modelChain(provider: Provider, tier: Exclude<Tier, "fallback">): string[] {
  const fallbacks = MODEL_IDS[provider].fallback.split(",").map((s) => s.trim()).filter(Boolean);
  return [MODEL_IDS[provider][tier], ...fallbacks];
}

export function modelLabel(provider: Provider, tier: Tier = "fast") {
  return MODEL_IDS[provider][tier];
}

export function providerConfigured(provider: Provider) {
  return provider === "claude"
    ? !!process.env.ANTHROPIC_API_KEY
    : !!(process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY);
}
