import { NextResponse } from "next/server";
import { z } from "zod";
import { routeUser } from "@/lib/supabase/route";
import { generatePortraits, scenarioConfigured } from "@/lib/scenario";

export const maxDuration = 300;

const body = z.object({
  name: z.string().min(1).max(40),
  description: z.string().min(10).max(600),
  personality: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  const auth = await routeUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;
  if (!scenarioConfigured()) return NextResponse.json({ error: "Scenario API key/secret not configured." }, { status: 500 });

  const parsed = body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Give your guide a name and a description of at least 10 characters." }, { status: 400 });
  const { name, description, personality } = parsed.data;

  await supabase.from("avatars").upsert({
    user_id: user.id, name, description, personality: personality ?? null,
    status: "generating", error: null, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  try {
    const { prompt, candidates } = await generatePortraits(description, 4);
    await supabase.from("avatars").update({ style_prompt: prompt, candidates, status: "portraits_ready" }).eq("user_id", user.id);
    return NextResponse.json({ candidates });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("portrait generation failed", msg);
    await supabase.from("avatars").update({ status: "error", error: msg }).eq("user_id", user.id);
    return NextResponse.json({ error: "Image generation failed. Check the Scenario key and try again." }, { status: 502 });
  }
}
