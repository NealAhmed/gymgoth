import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { DayView } from "@/components/day-view";
import { getSession } from "@/lib/session";

async function TodayContent() {
  const { today } = await getSession();
  return <DayView date={today} />;
}

export default function TodayPage() {
  return <Suspense fallback={<PageSkeleton />}><TodayContent /></Suspense>;
}
