import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { completeOnboarding } from "@/app/actions/onboarding";
import { GymInterview } from "@/components/gym-interview";
import { getGymProfile } from "@/lib/data";
import { getSession } from "@/lib/session";

async function GymOnboardingPageContent() {
  const { supabase, user, avatar, images, profile } = await getSession();
  const gym = await getGymProfile(supabase, user.id);
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">Step 2 of 2 · Your gym</p>
        <h1 className="text-2xl font-semibold">Where do you train?</h1>
      </div>
      <GymInterview coachName={avatar?.name ?? "Coach"} coachFace={images.portrait} userName={profile.display_name}
        initial={gym} onboarding />
      <form action={completeOnboarding} className="text-center">
        <button className="text-xs text-muted-foreground underline">Skip for now</button>
      </form>
    </div>
  );
}

export default function GymOnboardingPage() {
  return <Suspense fallback={<PageSkeleton />}><GymOnboardingPageContent /></Suspense>;
}
