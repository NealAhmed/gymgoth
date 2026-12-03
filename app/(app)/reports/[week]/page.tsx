import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { notFound } from "next/navigation";
import { AvatarFace } from "@/components/avatar-face";
import { Markdown } from "@/components/markdown";
import { Card, CardContent } from "@/components/ui/card";
import { markReportSeen } from "@/app/actions/day";
import { fromKg, type WeekStats } from "@/lib/nutrition";
import { getSession } from "@/lib/session";
import type { Mood } from "@/lib/types";

async function ReportContent({ params }: PageProps<"/reports/[week]">) {
  const { week } = await params;
  const { supabase, user, profile, avatar, images } = await getSession();
  const { data: report } = await supabase.from("weekly_reports").select("*").eq("user_id", user.id).eq("week_start", week).maybeSingle();
  if (!report) notFound();
  if (!report.seen_at) await markReportSeen(report.id);
  const s = report.stats as WeekStats;
  const unit = profile.weight_unit;
  const mood = (report.mood ?? "neutral") as Mood;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <AvatarFace src={images.moods[mood] ?? images.portrait} mood={mood} name={avatar?.name} size={64} />
        <p className="text-sm text-muted-foreground">{avatar?.name ?? "Coach"}&apos;s weekly report</p>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <Tile label="Avg kcal" value={s.avgKcal ?? "—"} />
        <Tile label="Workouts" value={s.workouts} />
        <Tile label="Days logged" value={`${s.daysLogged}/7`} />
        <Tile label="Weight Δ" value={s.weightChange != null ? `${s.weightChange > 0 ? "+" : ""}${fromKg(s.weightChange, unit).toFixed(1)} ${unit}` : "—"} />
      </div>
      <Card><CardContent><Markdown>{report.content}</Markdown></CardContent></Card>
    </div>
  );
}

const Tile = ({ label, value }: { label: string; value: string | number }) => (
  <div className="rounded-xl border bg-background p-3"><p className="text-xl font-semibold tabular-nums">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>
);

export default function ReportPage(props: PageProps<"/reports/[week]">) {
  return <Suspense fallback={<PageSkeleton />}><ReportContent {...props} /></Suspense>;
}
