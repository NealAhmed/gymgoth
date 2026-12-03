import { NextResponse } from "next/server";
import { routeUser } from "@/lib/supabase/route";
import { avatarImages, getAvatar } from "@/lib/data";

export async function GET() {
  const auth = await routeUser();
  if ("error" in auth) return auth.error;
  const avatar = await getAvatar(auth.supabase, auth.user.id);
  const images = await avatarImages(auth.supabase, avatar);
  return NextResponse.json({ status: avatar?.status ?? "none", error: avatar?.error ?? null, ...images });
}
