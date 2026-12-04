import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compactMemory } from "@/lib/ai/tasks";
import { coachMemories } from "@/lib/ai/persona";
import type { Provider } from "@/lib/types";

/** Once this many chat messages haven't been folded into memory yet, compact them. */
export const COMPACT_AT = 30;
/** The newest messages stay "live" in the chat after compaction, so the conversation flows on naturally. */
export const KEEP_LIVE = 6;

/**
 * Long-term memory for the coach chat (like a compaction):
 * when 30 un-compacted messages pile up, the AI reads the oldest ones, decides which details are worth
 * keeping forever (coach_memories), rewrites the running summary (coach_state), and marks them compacted.
 * The chat then sends: character sheet + permanent memories + summary + the live (un-compacted) messages.
 * Messages are never deleted — the chat screen still shows them.
 */
export async function compactIfNeeded(supabase: SupabaseClient, userId: string, provider: Provider) {
  const { data: live } = await supabase.from("chat_messages").select("id, role, content, created_at")
    .eq("user_id", userId).eq("context", "coach").eq("compacted", false).order("created_at");
  if (!live || live.length < COMPACT_AT) return { compacted: 0 };

  const batch = live.slice(0, live.length - KEEP_LIVE);
  const [memories, { data: state }] = await Promise.all([
    coachMemories(supabase, userId),
    supabase.from("coach_state").select("summary").eq("user_id", userId).maybeSingle(),
  ]);
  // Short ids are easier for the model to echo back than UUIDs
  const idOf = new Map(memories.map((m, i) => [`m${i + 1}`, m.id]));

  const result = await compactMemory(provider, {
    today: new Date().toISOString().slice(0, 10),
    existingMemories: memories.map((m, i) => ({ id: `m${i + 1}`, fact: m.fact })),
    previousSummary: state?.summary || null,
    newMessages: batch.map((m) => ({ at: (m.created_at as string).slice(0, 16), from: m.role === "user" ? "user" : "coach", text: m.content })),
  });

  const now = new Date().toISOString();
  const clean = (s: string) => s.trim().slice(0, 300);
  const removals = result.remove.map((k) => idOf.get(k)).filter((x): x is string => !!x);
  const updates = result.update.filter((u) => idOf.has(u.id) && u.fact.trim());
  const adds = result.add.map(clean).filter(Boolean);

  await Promise.all([
    removals.length ? supabase.from("coach_memories").delete().in("id", removals) : null,
    ...updates.map((u) => supabase.from("coach_memories").update({ fact: clean(u.fact), updated_at: now }).eq("id", idOf.get(u.id)!)),
    adds.length ? supabase.from("coach_memories").insert(adds.map((fact) => ({ user_id: userId, fact }))) : null,
    supabase.from("coach_state").upsert({ user_id: userId, summary: result.summary.trim(), updated_at: now }),
  ]);
  // Only mark them done once the memory is saved, so a failure just retries next time
  await supabase.from("chat_messages").update({ compacted: true }).in("id", batch.map((m) => m.id));
  console.info(`[memory] compacted ${batch.length} messages: +${adds.length} ~${updates.length} -${removals.length}`);
  return { compacted: batch.length, added: adds, updated: updates.length, removed: removals.length };
}
