import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { WorkoutLogger } from "@/components/workout-logger";
import { recentWorkoutNames } from "@/app/actions/log";
import { getGymProfile } from "@/lib/data";
import { addDays } from "@/lib/dates";
import { workoutNudge } from "@/lib/workout-encourage";
import type { WorkoutPlan } from "@/lib/ai/schemas";
import { LockedNotice, resolveLogDate } from "../shared";

async function WorkoutContent({ searchParams }: PageProps<"/log/workout">) {
  const { date, locked, returnTo, label, session } = await resolveLogDate(await searchParams);
  if (locked) return <LockedNotice date={date} />;
  const { supabase, user, avatar, images, profile } = session;
  const [recent, gym, { data: saved }, { data: week }] = await Promise.all([
    recentWorkoutNames(),
    getGymProfile(supabase, user.id),
    supabase.from("workout_plans").select("plan").eq("user_id", user.id).eq("date", date).maybeSingle(),
    supabase.from("workouts").select("days!inner(date)").eq("user_id", user.id)
      .gte("days.date", addDays(date, -6)).lte("days.date", date),
  ]);
  const dates = (week ?? []).map((w) => (w.days as unknown as { date: string }).date);
  const nudge = workoutNudge({ today: date, dates, goal: profile.goal, name: profile.display_name });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Log exercise <span className="text-sm font-normal text-muted-foreground">· {label}</span></h1>
      <WorkoutLogger date={date} returnTo={returnTo} unit={profile.weight_unit} recent={recent}
        planner={{ coachName: avatar?.name ?? "Coach", coachFace: images.portrait, hasGym: !!gym, initialPlan: (saved?.plan as WorkoutPlan) ?? null, nudge }} />
    </div>
  );
}

export default function WorkoutPage(props: PageProps<"/log/workout">) {
  return <Suspense fallback={<PageSkeleton />}><WorkoutContent {...props} /></Suspense>;
}
