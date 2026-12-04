import Link from "next/link";
import { ChevronLeft, ChevronRight, Dumbbell, Lock, Plus, Scale, Utensils } from "lucide-react";
import { AvatarFace } from "@/components/avatar-face";
import { DeleteButton } from "@/components/delete-button";
import { LockDayButton, RerunAdviceButton, UnlockDayButton } from "@/components/lock-day-button";
import { Markdown } from "@/components/markdown";
import { QuickChat } from "@/components/quick-chat";
import { StatBar } from "@/components/stat-bar";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, prettyDate } from "@/lib/dates";
import { dayTotals, getDayDetail } from "@/lib/data";
import { fromKg } from "@/lib/nutrition";
import { distanceUnit, fromKm, round } from "@/lib/units";
import { getSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { Mood } from "@/lib/types";

export async function DayView({ date }: { date: string }) {
  const { supabase, user, profile, avatar, images, today } = await getSession();
  const detail = await getDayDetail(supabase, user.id, date);
  const t = dayTotals(detail);
  const locked = !!detail.day?.locked_at;
  const isToday = date === today;
  const unit = profile.weight_unit;

  // Avatar mood: this day's mood if locked, otherwise the most recent locked day's mood
  let mood: Mood = "neutral";
  if (detail.day?.mood) mood = detail.day.mood;
  else {
    const { data } = await supabase.from("days").select("mood").eq("user_id", user.id).not("mood", "is", null)
      .lte("date", date).order("date", { ascending: false }).limit(1).maybeSingle();
    if (data?.mood) mood = data.mood as Mood;
  }

  const [{ data: yesterday }, { data: report }] = isToday ? await Promise.all([
    supabase.from("days").select("locked_at").eq("user_id", user.id).eq("date", addDays(date, -1)).maybeSingle(),
    supabase.from("weekly_reports").select("id, week_start").eq("user_id", user.id).is("seen_at", null)
      .order("week_start", { ascending: false }).limit(1).maybeSingle(),
  ]) : [{ data: null }, { data: null }];
  const yesterdayNeedsLock = isToday && yesterday && !yesterday.locked_at;

  const q = isToday ? "" : `?date=${date}`;
  const greeting = profile.display_name ? `Hey ${profile.display_name}!` : "Hey there!";

  return (
    <div className="space-y-4">
      {/* date navigation */}
      <div className="flex items-center justify-between">
        <Link href={`/day/${addDays(date, -1)}`} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Previous day"><ChevronLeft /></Link>
        <div className="text-center">
          <p className="font-semibold">{isToday ? "Today" : prettyDate(date)}</p>
          {locked && <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground"><Lock className="size-3" /> Locked</p>}
        </div>
        {date < today
          ? <Link href={addDays(date, 1) === today ? "/today" : `/day/${addDays(date, 1)}`} className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Next day"><ChevronRight /></Link>
          : <span className="size-8" />}
      </div>

      {/* coach */}
      <Card className="overflow-hidden pt-0">
        {(images.moods[mood] ?? images.portrait)
          ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
            <img src={images.moods[mood] ?? images.portrait!} alt={`${avatar?.name ?? "Coach"} looking ${mood}`}
              className="aspect-square w-full object-contain bg-muted" />
          )
          : <div className="flex justify-center pt-6"><AvatarFace mood={mood} size={120} /></div>}
        <CardContent>
          <div className="min-w-0 space-y-1">
            <p className="font-semibold">{avatar?.name ?? "Coach"}</p>
            <p className="text-sm text-muted-foreground">
              {locked ? "Here's how this day went 👇 Need to fix something? Unlock it below."
                : isToday ? `${greeting} Log your meals, training and weight, then lock the day for my take.`
                : "This day isn't locked yet — finish logging and lock it for feedback."}
            </p>
          </div>
        </CardContent>
      </Card>

      <QuickChat coachName={avatar?.name ?? "Coach"} />

      {report && (
        <Link href={`/reports/${report.week_start}`} className="block rounded-xl bg-violet-600 p-4 text-white shadow">
          <p className="font-semibold">📊 Your weekly report is ready</p>
          <p className="text-sm opacity-90">Week of {prettyDate(report.week_start)} — tap to read</p>
        </Link>
      )}
      {yesterdayNeedsLock && (
        <Link href={`/day/${addDays(date, -1)}`} className="block rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          Yesterday isn&apos;t locked yet — review and lock it for advice →
        </Link>
      )}

      {/* totals */}
      <Card>
        <CardContent className="space-y-3">
          <StatBar label="Calories" value={t.kcal} target={profile.kcal_target} unit="kcal" />
          <StatBar label="Protein" value={t.protein} target={profile.protein_target_g} unit="g" />
          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
            <Mini label="Carbs" value={`${Math.round(t.carbs)} g`} />
            <Mini label="Fat" value={`${Math.round(t.fat)} g`} />
            <Mini label="Burned" value={`${t.kcalBurned} kcal`} />
          </div>
        </CardContent>
      </Card>

      {/* meals */}
      <Section title="Meals" icon={<Utensils className="size-4" />} addHref={!locked ? `/log/meal${q}` : null}>
        {detail.meals.length === 0 && <Empty>No meals logged.</Empty>}
        {detail.meals.map((m) => (
          <Row key={m.id} title={m.description ?? "Meal"} sub={`${m.meal_type} · P ${Math.round(m.protein_g)} · C ${Math.round(m.carbs_g)} · F ${Math.round(m.fat_g)}`}
            right={`${m.total_kcal} kcal`} action={!locked && <DeleteButton kind="meal" id={m.id} />} />
        ))}
      </Section>

      {/* workouts */}
      <Section title="Exercise" icon={<Dumbbell className="size-4" />} addHref={!locked ? `/log/workout${q}` : null}>
        {detail.workouts.length === 0 && <Empty>No exercise logged.</Empty>}
        {detail.workouts.map((w) => (
          <Row key={w.id} title={w.name}
            sub={[w.duration_min && `${w.duration_min} min`, w.distance_km && `${round(fromKm(Number(w.distance_km), unit), 2)} ${distanceUnit(unit)}`,
              w.workout_sets.length && `${w.workout_sets.length} sets`, w.intensity && `intensity ${w.intensity}/5`].filter(Boolean).join(" · ")}
            right={w.est_kcal_burned ? `~${w.est_kcal_burned} kcal` : ""} action={!locked && <DeleteButton kind="workout" id={w.id} />} />
        ))}
      </Section>

      {/* weight */}
      <Section title="Weight" icon={<Scale className="size-4" />} addHref={!locked ? `/log/weight${q}` : null} addLabel={detail.weight ? "Edit" : "Add"}>
        {detail.weight
          ? <p className="text-2xl font-semibold tabular-nums">{fromKg(Number(detail.weight.weight_kg), unit).toFixed(1)} <span className="text-sm font-normal text-muted-foreground">{unit}</span></p>
          : <Empty>No weight logged.</Empty>}
      </Section>

      {/* lock / advice */}
      {locked ? (
        <Card className="border-violet-500/30 bg-violet-500/10">
          <CardHeader><CardTitle>{avatar?.name ?? "Coach"}&apos;s take</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {detail.day?.advice ? <Markdown>{detail.day.advice}</Markdown> : <Empty>No advice saved.</Empty>}
            <div className="flex gap-2">
              <UnlockDayButton date={date} className="flex-1" />
              <RerunAdviceButton date={date} />
            </div>
          </CardContent>
        </Card>
      ) : date <= today && (
        <Card>
          <CardContent className="space-y-3">
            {detail.day?.advice && (
              <details className="rounded-lg border bg-muted/40 p-2.5 text-sm">
                <summary className="cursor-pointer text-xs text-muted-foreground">Previous take (before you unlocked) — lock again for a fresh one</summary>
                <div className="pt-2"><Markdown>{detail.day.advice}</Markdown></div>
              </details>
            )}
            <ul className="space-y-1 text-sm">
              <Check ok={detail.meals.length > 0}>Meals logged</Check>
              <Check ok={detail.workouts.length > 0} optional>Exercise logged (or rest day)</Check>
              <Check ok={!!detail.weight}>Weight logged</Check>
            </ul>
            <LockDayButton date={date} label={detail.day?.advice ? "Re-lock & get new advice" : undefined} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Section({ title, icon, addHref, addLabel = "Add", children }: {
  title: string; icon: React.ReactNode; addHref: string | null; addLabel?: string; children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">{icon}{title}</CardTitle>
        {addHref && <Link href={addHref} className={buttonVariants({ variant: "outline", size: "sm" })}><Plus /> {addLabel}</Link>}
      </CardHeader>
      <CardContent className="space-y-2">{children}</CardContent>
    </Card>
  );
}

function Row({ title, sub, right, action }: { title: string; sub: string; right: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b pb-2 last:border-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs capitalize text-muted-foreground">{sub}</p>
      </div>
      <span className="text-sm tabular-nums">{right}</span>
      {action}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-muted/60 py-2"><p className="text-muted-foreground">{label}</p><p className="font-medium tabular-nums">{value}</p></div>
);
const Check = ({ ok, optional, children }: { ok: boolean; optional?: boolean; children: React.ReactNode }) => (
  <li className={cn("flex items-center gap-2", !ok && !optional && "text-amber-400")}>{ok ? "✅" : optional ? "➖" : "⚠️"} {children}</li>
);
