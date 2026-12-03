import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import Link from "next/link";
import { Lock } from "lucide-react";
import { CaloriesChart, WeightChart } from "@/components/trend-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, prettyDate } from "@/lib/dates";
import { snapshots } from "@/lib/data";
import { fromKg, movingAverage } from "@/lib/nutrition";
import { getSession } from "@/lib/session";

async function HistoryContent({ searchParams }: PageProps<"/history">) {
  const sp = await searchParams;
  const range = sp.range === "90" ? 90 : 30;
  const { supabase, user, profile, today } = await getSession();
  const unit = profile.weight_unit;
  const days = await snapshots(supabase, user.id, addDays(today, -(range - 1)), today);

  // 7-day average computed over actual weigh-ins, mapped back onto dates
  const weighed = days.filter((d) => d.weightKg != null);
  const avgs = movingAverage(weighed.map((d) => fromKg(d.weightKg!, unit)));
  const avgByDate = new Map(weighed.map((d, i) => [d.date, avgs[i]]));
  const points = days.map((d) => ({
    date: d.date,
    label: new Date(d.date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
    kcal: d.kcal || null,
    weight: d.weightKg != null ? Math.round(fromKg(d.weightKg, unit) * 10) / 10 : null,
    avg: avgByDate.get(d.date) ?? null,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">History</h1>
        <div className="flex gap-1 text-xs">
          {[30, 90].map((r) => (
            <Link key={r} href={`/history?range=${r}`} className={`rounded-full px-3 py-1 ${range === r ? "bg-foreground text-background" : "border"}`}>{r}d</Link>
          ))}
          <Link href="/reports" className="rounded-full border px-3 py-1">Reports</Link>
        </div>
      </div>
      <Card><CardHeader><CardTitle className="text-base">Weight ({unit})</CardTitle></CardHeader><CardContent><WeightChart data={points} unit={unit} /></CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">Calories</CardTitle></CardHeader><CardContent><CaloriesChart data={points} target={profile.kcal_target} /></CardContent></Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Days</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {[...days].reverse().map((d) => (
            <Link key={d.date} href={d.date === today ? "/today" : `/day/${d.date}`} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-24 shrink-0">{prettyDate(d.date)}</span>
              <span className="flex-1 truncate text-xs text-muted-foreground">
                {[d.kcal && `${d.kcal} kcal`, d.workouts && `${d.workouts} workout${d.workouts > 1 ? "s" : ""}`, d.weightKg && `${fromKg(d.weightKg, unit).toFixed(1)} ${unit}`].filter(Boolean).join(" · ") || "—"}
              </span>
              {d.locked && <Lock className="size-3.5 text-violet-400" aria-label="Locked" />}
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function HistoryPage(props: PageProps<"/history">) {
  return <Suspense fallback={<PageSkeleton />}><HistoryContent {...props} /></Suspense>;
}
