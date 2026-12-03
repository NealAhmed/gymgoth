import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { avatarImages, getAvatar, getProfile } from "@/lib/data";
import { dateInTz } from "@/lib/dates";

/** Per-request cached: user, profile, avatar + image URLs, and today's date in their timezone. */
export const getSession = cache(async () => {
  // Everything below is per-request (cookies, clock, DB). Tells Cache Components not to prerender it.
  await io();
  const { supabase, user } = await requireUser();
  const [profile, avatar] = await Promise.all([getProfile(supabase, user.id), getAvatar(supabase, user.id)]);
  const images = await avatarImages(supabase, avatar);
  return { supabase, user, profile, avatar, images, today: dateInTz(profile.timezone) };
});

export async function requireOnboarded() {
  const s = await getSession();
  if (!s.profile.onboarded_at) redirect(s.profile.kcal_target ? "/onboarding/gym" : "/onboarding");
  return s;
}
