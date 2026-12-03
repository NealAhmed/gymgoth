import { Suspense } from "react";
import { GymInterview } from "@/components/gym-interview";
import { PageSkeleton } from "@/components/page-skeleton";
import { getGymProfile } from "@/lib/data";
import { getSession } from "@/lib/session";

async function GymSetupContent() {
  const { supabase, user, avatar, images, profile } = await getSession();
  const gym = await getGymProfile(supabase, user.id);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Your gym</h1>
      <GymInterview coachName={avatar?.name ?? "Coach"} coachFace={images.portrait} userName={profile.display_name} initial={gym} />
    </div>
  );
}

export default function GymSetupPage() {
  return <Suspense fallback={<PageSkeleton />}><GymSetupContent /></Suspense>;
}
