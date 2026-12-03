import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import Link from "next/link";
import { GenerateReportButton } from "@/components/generate-report-button";
import { Card, CardContent } from "@/components/ui/card";
import { prettyDate } from "@/lib/dates";
import { getSession } from "@/lib/session";

async function ReportsContent() {
  const { supabase, user } = await getSession();
  const { data: reports } = await supabase.from("weekly_reports").select("id, week_start, content, seen_at")
    .eq("user_id", user.id).order("week_start", { ascending: false });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Weekly reports</h1>
      <p className="text-sm text-muted-foreground">A new report arrives every Monday morning.</p>
      <GenerateReportButton />
      {(reports ?? []).map((r) => (
        <Link key={r.id} href={`/reports/${r.week_start}`}>
          <Card className="mb-2"><CardContent className="flex items-center justify-between">
            <div>
              <p className="font-medium">{r.content.split("\n")[0].replace(/^#\s*/, "")}</p>
              <p className="text-xs text-muted-foreground">Week of {prettyDate(r.week_start)}</p>
            </div>
            {!r.seen_at && <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs text-white">New</span>}
          </CardContent></Card>
        </Link>
      ))}
    </div>
  );
}

export default function ReportsPage() {
  return <Suspense fallback={<PageSkeleton />}><ReportsContent /></Suspense>;
}
