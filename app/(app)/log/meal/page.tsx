import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { MealLogger } from "@/components/meal-logger";
import { LockedNotice, resolveLogDate } from "../shared";

async function MealContent({ searchParams }: PageProps<"/log/meal">) {
  const { date, locked, returnTo, label, session } = await resolveLogDate(await searchParams);
  if (locked) return <LockedNotice date={date} />;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Log a meal <span className="text-sm font-normal text-muted-foreground">· {label}</span></h1>
      <MealLogger date={date} returnTo={returnTo} coachName={session.avatar?.name ?? "Coach"}
        coachFace={session.images.moods.happy ?? session.images.portrait} />
    </div>
  );
}

export default function MealPage(props: PageProps<"/log/meal">) {
  return <Suspense fallback={<PageSkeleton />}><MealContent {...props} /></Suspense>;
}
