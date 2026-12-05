"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, ClipboardList, Loader2, PenLine, Send, Settings2, X } from "lucide-react";
import { clearWorkoutPlan, planWorkoutFor } from "@/app/actions/gym";
import type { WorkoutInput } from "@/app/actions/log";
import { AvatarFace } from "@/components/avatar-face";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { WorkoutPlan } from "@/lib/ai/schemas";
import type { Units } from "@/lib/units";
import { cn } from "@/lib/utils";

const DEFAULT_ASK = "Suggest something.";

/** Turns the coach's plan (or some of its exercises) into logger rows: one row per set, with the suggested reps and weight. */
export function planToWorkout(plan: WorkoutPlan, unit: Units, only?: Set<number>): WorkoutInput {
  const exercises = plan.exercises.filter((_, i) => !only || only.has(i));
  return {
    type: "gym", name: plan.title, duration_min: only ? null : plan.durationMin, intensity: 3, distance_km: null, notes: null,
    sets: exercises.flatMap((e) => Array.from({ length: Math.max(1, Math.round(e.sets)) }, () => ({
      exercise: e.name, reps: Number.parseInt(e.reps, 10) || null, weight: e.weight, unit,
    }))),
  };
}

/** The coach's nudge at the top of the workout screen. */
export function CoachNudge({ coachName, coachFace, text }: { coachName: string; coachFace: string | null; text: string }) {
  return (
    <Card className="border-violet-500/30 bg-violet-500/10">
      <CardContent className="flex items-center gap-3">
        <AvatarFace src={coachFace} name={coachName} size={48} className="ring-1 ring-violet-500/40" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{coachName}</p>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * "Ask the coach to suggest a workout routine": a chat box (pre-filled with "Suggest something."),
 * her plan with selectable exercises, and the way out — "I'll tell you what I did."
 */
export function WorkoutPlanner({ date, unit, coachName, coachFace, hasGym, initialPlan, onUse, onManual }: {
  date: string; unit: Units; coachName: string; coachFace: string | null; hasGym: boolean;
  initialPlan: WorkoutPlan | null; onUse: (w: WorkoutInput) => void; onManual: () => void;
}) {
  const [plan, setPlan] = useState<WorkoutPlan | null>(initialPlan);
  const [ask, setAsk] = useState(initialPlan ? "" : DEFAULT_ASK);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, start] = useTransition();

  function send() {
    const text = ask.trim();
    if (!text) return;
    start(async () => {
      const r = await planWorkoutFor(date, text === DEFAULT_ASK ? "" : text);
      if (!r.ok) { toast.error(r.error); return; }
      setPlan(r.plan); setPicked(new Set()); setAsk("");
    });
  }

  function use(only?: Set<number>) {
    if (!plan) return;
    onUse(planToWorkout(plan, unit, only));
    toast.success("Loaded below — update your actual reps and weights as you go.");
    setTimeout(() => document.getElementById("workout-form")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  function clear() {
    const prev = plan;
    setPlan(null); setPicked(new Set()); setAsk(DEFAULT_ASK);
    clearWorkoutPlan(date).then((r) => { if (!r.ok) { setPlan(prev); toast.error("Couldn't clear it — try again."); } });
  }

  const toggle = (i: number) => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm font-semibold">Ask {coachName} to suggest a workout routine</p>
          {hasGym && <Link href="/log/workout/setup" aria-label="Edit gym setup" className="p-1 text-muted-foreground hover:text-foreground"><Settings2 className="size-4" /></Link>}
        </div>

        {!hasGym ? (
          <div className="flex items-center gap-3 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3">
            <p className="flex-1 text-sm">Tell me what your gym has first, so I only suggest things you can actually do.</p>
            <Link href="/log/workout/setup" className={buttonVariants({ size: "sm" })}>Set up</Link>
          </div>
        ) : (
          <>
            {plan && (
              <div className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <AvatarFace src={coachFace} name={coachName} size={32} />
                  <p className="rounded-2xl border bg-card px-3 py-2">{plan.reply}</p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="flex-1 font-medium">{plan.title}</p>
                  <Button variant="ghost" size="sm" onClick={clear} disabled={busy} className="h-7 text-muted-foreground">
                    <X /> Clear
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{plan.focus} · ~{Math.round(plan.durationMin)} min</p>
                <p className="text-xs"><span className="font-medium">Warm-up:</span> {plan.warmup}</p>
                <ol className="space-y-1.5">
                  {plan.exercises.map((e, i) => {
                    const on = picked.has(i);
                    return (
                      <li key={i}>
                        <button type="button" onClick={() => toggle(i)} aria-pressed={on}
                          className={cn("flex w-full gap-2.5 rounded-lg border px-2.5 py-1.5 text-left transition",
                            on ? "border-violet-500 bg-violet-500/15" : "bg-background/50 hover:bg-muted")}>
                          <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                            on ? "border-violet-500 bg-violet-600 text-white" : "border-muted-foreground/50")}>
                            {on && <Check className="size-3" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex justify-between gap-2">
                              <span className="font-medium">{e.name}</span>
                              <span className="shrink-0 tabular-nums text-muted-foreground">
                                {e.sets} × {e.reps}{e.weight != null ? ` @ ${e.weight} ${unit}` : ""}
                              </span>
                            </span>
                            <span className="block text-xs text-muted-foreground">{e.cue}{e.restSec ? ` · rest ${e.restSec}s` : ""}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {plan.finisher && <p className="text-xs"><span className="font-medium">Finisher:</span> {plan.finisher}</p>}
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => use()}><ClipboardList /> Use the whole workout</Button>
                  <Button variant="secondary" className="flex-1" disabled={!picked.size} onClick={() => use(picked)}>
                    Use selected{picked.size ? ` (${picked.size})` : ""}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Tap exercises to pick just some of them.</p>
              </div>
            )}

            {busy && (
              <div className="flex gap-2">
                <AvatarFace src={coachFace} name={coachName} size={32} />
                <div className="flex items-center gap-1 rounded-2xl border bg-card px-3 py-2">
                  {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 120}ms` }} />)}
                </div>
              </div>
            )}

            <form className="flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <Input value={ask} onChange={(e) => setAsk(e.target.value)} disabled={busy} maxLength={500}
                placeholder={plan ? "Ask for changes, e.g. swap squats, only 30 min" : DEFAULT_ASK}
                className="h-9 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent" />
              <Button type="submit" size="icon" disabled={busy || !ask.trim()} aria-label={`Send to ${coachName}`}>
                {busy ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            </form>
          </>
        )}

        <Button variant="outline" className="w-full" onClick={onManual}><PenLine /> I&apos;ll tell you what I did.</Button>
      </CardContent>
    </Card>
  );
}
