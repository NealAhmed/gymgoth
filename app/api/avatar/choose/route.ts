import { after, NextResponse } from "next/server";
import { z } from "zod";
import { routeUser } from "@/lib/supabase/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { downloadAsset, generateMood } from "@/lib/scenario";
import { MOODS, type Mood } from "@/lib/types";

export const maxDuration = 300;

/** Saves the chosen portrait, then generates all mood faces in the background. */
export async function POST(req: Request) {
  const auth = await routeUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;

  const parsed = z.object({ assetId: z.string().min(3) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Pick a portrait first." }, { status: 400 });
  const { assetId } = parsed.data;

  const { data: avatar } = await supabase.from("avatars").select("description, candidates").eq("user_id", user.id).single();
  if (!avatar || !(avatar.candidates as { assetId: string }[]).some((c) => c.assetId === assetId)) {
    return NextResponse.json({ error: "That portrait isn't one of your options." }, { status: 400 });
  }

  const img = await downloadAsset(assetId);
  const portraitPath = `${user.id}/avatar/portrait-${Date.now()}.png`;
  const { error } = await supabase.storage.from("avatars").upload(portraitPath, img.bytes, { contentType: img.contentType });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from("avatars").update({
    portrait_path: portraitPath, portrait_asset_id: assetId, moods: {}, status: "moods_pending", error: null,
    updated_at: new Date().toISOString(),
  }).eq("user_id", user.id);

  // Runs after the response is sent. Uses the service-role client because request cookies are gone by then.
  after(async () => {
    const admin = createAdminClient();
    const stamp = Date.now();
    const results = await Promise.allSettled(MOODS.map(async (mood) => {
      const moodAsset = await generateMood(assetId, avatar.description as string, mood);
      const file = await downloadAsset(moodAsset);
      const path = `${user.id}/avatar/${mood}-${stamp}.png`;
      const { error: upErr } = await admin.storage.from("avatars").upload(path, file.bytes, { contentType: file.contentType });
      if (upErr) throw upErr;
      return [mood, path] as [Mood, string];
    }));
    const moods = Object.fromEntries(results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    failed.forEach((f) => console.error("mood generation failed", f.reason));
    await admin.from("avatars").update({
      moods, status: failed.length === MOODS.length ? "error" : "ready",
      error: failed.length ? `${failed.length} of ${MOODS.length} mood faces failed — you can retry from Settings.` : null,
      updated_at: new Date().toISOString(),
    }).eq("user_id", user.id);
  });

  return NextResponse.json({ ok: true });
}
