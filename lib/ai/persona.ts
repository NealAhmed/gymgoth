import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { coachPersona } from "@/lib/ai/prompts";
import type { Avatar, Profile } from "@/lib/types";

/**
 * Each coach has a character sheet in /coaches/<name>.md (frontmatter + markdown).
 * Edit those files to change how she talks; changes apply on the next message (cached in production only).
 */
export interface CoachSheet { name: string; tagline: string; greeting: string; body: string }

const cache = new Map<string, CoachSheet | null>();

export async function coachSheet(name: string | null | undefined): Promise<CoachSheet | null> {
  const slug = (name ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!slug) return null;
  if (process.env.NODE_ENV === "production" && cache.has(slug)) return cache.get(slug)!;
  let sheet: CoachSheet | null = null;
  try {
    const raw = (await readFile(path.join(process.cwd(), "coaches", `${slug}.md`), "utf8")).replace(/\r\n/g, "\n");
    const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    const meta = Object.fromEntries((m?.[1] ?? "").split("\n").map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x![1], x![2].trim()]));
    sheet = { name: meta.name ?? name!, tagline: meta.tagline ?? "", greeting: meta.greeting ?? "", body: (m?.[2] ?? raw).trim() };
  } catch {
    sheet = null; // no sheet for this coach yet: falls back to the short personality line
  }
  cache.set(slug, sheet);
  return sheet;
}

/** Facts she has promoted to permanent memory, oldest first. */
export async function coachMemories(supabase: SupabaseClient, userId: string): Promise<{ id: string; fact: string }[]> {
  const { data } = await supabase.from("coach_memories").select("id, fact").eq("user_id", userId).order("created_at");
  return data ?? [];
}

/**
 * The full "who she is" prompt for any AI task: character sheet + what she remembers about this user.
 * `withSummary` adds the running summary of older chats (used by the chat itself).
 */
export async function personaFor(
  supabase: SupabaseClient, userId: string,
  avatar: Pick<Avatar, "name" | "description" | "personality"> | null, profile: Profile,
  opts: { withSummary?: boolean } = {},
) {
  const [sheet, memories, state] = await Promise.all([
    coachSheet(avatar?.name),
    coachMemories(supabase, userId),
    opts.withSummary
      ? supabase.from("coach_state").select("summary").eq("user_id", userId).maybeSingle().then((r) => r.data?.summary ?? "")
      : Promise.resolve(""),
  ]);
  return coachPersona(avatar, profile, { sheet: sheet?.body ?? null, memories: memories.map((m) => m.fact), summary: state || null });
}
