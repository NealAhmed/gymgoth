import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { GoalsInterview } from "@/components/goals-interview";
import { DEFAULT_PORTRAIT } from "@/lib/coach";
import { getSession } from "@/lib/session";

async function OnboardingPageContent() {
  const { images } = await getSession(); // also makes sure the user is signed in
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">Step 1 of 2 · Your goals</p>
        <h1 className="text-2xl font-semibold">Meet your coach</h1>
      </div>
      <div className="mx-auto w-48 overflow-hidden rounded-2xl border border-violet-500/30 bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images.portrait ?? DEFAULT_PORTRAIT} alt="Your coach" className="aspect-square w-full object-contain" />
      </div>
      <GoalsInterview coachFace={images.portrait ?? DEFAULT_PORTRAIT} />
    </div>
  );
}

export default function OnboardingPage() {
  return <Suspense fallback={<PageSkeleton />}><OnboardingPageContent /></Suspense>;
}
