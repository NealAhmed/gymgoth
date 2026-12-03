import "server-only";
import type { Mood } from "@/lib/types";

const BASE = "https://api.cloud.scenario.com/v1";
const PORTRAIT_MODEL = process.env.SCENARIO_PORTRAIT_MODEL ?? "model_ideogram-v3-balanced";
const PORTRAIT_STYLE = process.env.SCENARIO_STYLE_PRESET ?? "C4D Cartoon";
const CHARACTER_MODEL = process.env.SCENARIO_CHARACTER_MODEL ?? "model_ideogram-character";

export function scenarioConfigured() {
  return !!(process.env.SCENARIO_API_KEY && process.env.SCENARIO_API_SECRET);
}

function authHeader() {
  const token = Buffer.from(`${process.env.SCENARIO_API_KEY}:${process.env.SCENARIO_API_SECRET}`).toString("base64");
  return `Basic ${token}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch with Scenario auth; retries 429 and 5xx with exponential backoff (per their docs). */
async function api<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: authHeader(), "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    await sleep(2 ** attempt * 1000);
    return api<T>(path, init, attempt + 1);
  }
  if (!res.ok) throw new Error(`Scenario ${init.method ?? "GET"} ${path} → ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

async function startJob(modelId: string, params: Record<string, unknown>): Promise<string> {
  const data = await api<{ job: { jobId: string } }>(`/generate/custom/${modelId}`, {
    method: "POST", body: JSON.stringify(params),
  });
  return data.job.jobId;
}

async function waitForJob(jobId: string, timeoutMs = 180_000): Promise<string[]> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const { job } = await api<{ job: { status: string; metadata?: { assetIds?: string[]; error?: string } } }>(`/jobs/${jobId}`);
    if (job.status === "success") return job.metadata?.assetIds ?? [];
    if (job.status === "failure" || job.status === "canceled") {
      throw new Error(`Scenario job ${jobId} ${job.status}: ${job.metadata?.error ?? "no details"}`);
    }
    await sleep(2500);
  }
  throw new Error(`Scenario job ${jobId} timed out`);
}

export async function assetUrl(assetId: string): Promise<string> {
  const { asset } = await api<{ asset: { url: string } }>(`/assets/${assetId}`);
  return asset.url;
}

export async function downloadAsset(assetId: string): Promise<{ bytes: ArrayBuffer; contentType: string }> {
  const res = await fetch(await assetUrl(assetId));
  if (!res.ok) throw new Error(`Downloading asset ${assetId} failed: ${res.status}`);
  return { bytes: await res.arrayBuffer(), contentType: res.headers.get("content-type") ?? "image/png" };
}

// ---------- prompts ----------
const STYLE = "cute 3D cartoon mascot style, soft studio lighting, clean bold shapes, vibrant friendly colors, plain soft pastel background, centered head-and-shoulders portrait, facing the viewer";

export function portraitPrompt(description: string) {
  return `Cartoon character portrait of a health and fitness coach: ${description}. ${STYLE}, neutral friendly smile.`;
}

export const MOOD_EXPRESSIONS: Record<Mood, string> = {
  happy: "big warm smile, cheerful eyes",
  proud: "proud confident grin, giving a thumbs up",
  neutral: "calm relaxed expression, gentle slight smile",
  concerned: "concerned caring expression, slightly furrowed brow",
  disappointed: "mildly disappointed expression, small frown, still kind",
  excited: "ecstatic excited expression, wide open smile, sparkling eyes, celebrating",
};

export function moodPrompt(description: string, mood: Mood) {
  return `The same cartoon character (${description}), ${MOOD_EXPRESSIONS[mood]}. ${STYLE}.`;
}

// ---------- high level ----------
/** Generates `count` portrait options in parallel (one job per seed). */
export async function generatePortraits(description: string, count = 4) {
  const prompt = portraitPrompt(description);
  const jobIds = await Promise.all(
    Array.from({ length: count }, () =>
      startJob(PORTRAIT_MODEL, {
        prompt, aspectRatio: "1:1", stylePreset: PORTRAIT_STYLE, styleType: "General",
        seed: Math.floor(Math.random() * 2_000_000_000),
      }),
    ),
  );
  const results = await Promise.allSettled(jobIds.map((id) => waitForJob(id)));
  const assetIds = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  if (!assetIds.length) {
    const firstErr = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    throw firstErr?.reason ?? new Error("Scenario returned no images");
  }
  const candidates = await Promise.all(assetIds.map(async (assetId) => ({ assetId, url: await assetUrl(assetId) })));
  return { prompt, candidates };
}

/** One mood face, using the chosen portrait as the character reference. */
export async function generateMood(referenceAssetId: string, description: string, mood: Mood) {
  const jobId = await startJob(CHARACTER_MODEL, {
    prompt: moodPrompt(description, mood),
    characterReferenceImage: referenceAssetId,
    styleType: "Fiction", aspectRatio: "1:1", renderingSpeed: "Default",
  });
  const [assetId] = await waitForJob(jobId);
  if (!assetId) throw new Error(`No image returned for mood ${mood}`);
  return assetId;
}
