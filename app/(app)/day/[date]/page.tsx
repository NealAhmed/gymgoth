import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { notFound, redirect } from "next/navigation";
import { DayView } from "@/components/day-view";
import { getSession } from "@/lib/session";

async function DayContent({ params }: PageProps<"/day/[date]">) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();
  const { today } = await getSession();
  if (date === today) redirect("/today");
  if (date > today) redirect("/today");
  return <DayView date={date} />;
}

export default function DayPage(props: PageProps<"/day/[date]">) {
  return <Suspense fallback={<PageSkeleton />}><DayContent {...props} /></Suspense>;
}
