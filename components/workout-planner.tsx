"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ClipboardList, Loader2, Settings2, Sparkles } from "lucide-react";
import { planWorkoutFor } from "@/app/actions/gym";
import type { WorkoutInput } from "@/app/actions/log";
import { AvatarFace } from "@/components/avatar-face";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { WorkoutPlan } from "@/lib/ai/schemas";
import type { Units } from "@/lib/units";

/** Turns the coach's plan into logger rows: one row per set, with the suggested reps and weight. */
export function planToWorkout(plan: WorkoutPlan, unit: Units): WorkoutInput {
  return {
    type: "gym", name: plan.title, duration_min: plan.durationMin, intensity: 3, distance_km: null, notes: null,
    sets: plan.exercises.flatMap((e) => Array.from({ length: Math.max(1, Math.round(e.sets)) }, () => ({
      exercise: e.name, reps: Number.parseInt(e.reps, 10) || null, weight: e.weight, unit,
    }))),
  };
}

export function WorkoutPlanner({ date, unit, coachName, coachFace, hasGym, initialPlan, onUse }: {
  date: string; unit: Units; coachName: string; coachFace: string | null; hasGym: boolean;
  initialPlan: WorkoutPlan | null; onUse: (w: WorkoutInput) => void;
}) {
  const [plan, setPlan] = useState<WorkoutPlan | null>(initialPlan);
  const [request, setRequest] = useState("");
  const [busy, start] = useTransition();

  if (!hasGym) {
    return (
      <Card className="border-violet-500/30 bg-violet-500/10">
        <CardContent className="flex items-center gap-3">
          <AvatarFace src={coachFace} name={coachName} size={48} />
          <p className="flex-1 text-sm">Tell me what your gym has and I&apos;ll plan your sessions.</p>
          <Link href="/log/workout/setup" className={buttonVariants({ size: "sm" })}>Set up</Link>
        </CardContent>
      </Card>
    );
  }

  function generate() {
    start(async () => {
      const r = await planWorkoutFor(date, request);
      if (!r.ok) { toast.error(r.error); return; }
      setPlan(r.plan); setRequest("");
    });
  }

  return (
    <Card className="border-violet-500/30">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <AvatarFace src={coachFace} name={coachName} size={40} />
          <p className="flex-1 text-sm font-medium">{plan ? plan.title : `Plan with ${coachName}`}</p>
          <Link href="/log/workout/setup" aria-label="Edit gym setup" className="p-1 text-muted-foreground hover:text-foreground"><Settings2 className="size-4" /></Link>
        </div>

        {plan && (
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">{plan.reply}</p>
            <p className="text-xs"><span className="font-medium">Focus:</span> {plan.focus} · ~{Math.round(plan.durationMin)} min</p>
            <p className="text-xs"><span className="font-medium">Warm-up:</span> {plan.warmup}</p>
            <ol className="space-y-1.5">
              {plan.exercises.map((e, i) => (
                <li key={i} className="rounded-lg border bg-background/50 px-2.5 py-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">{e.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {e.sets} × {e.reps}{e.weight != null ? ` @ ${e.weight} ${unit}` : ""}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{e.cue}{e.restSec ? ` · rest ${e.restSec}s` : ""}</p>
                </li>
              ))}
            </ol>
            {plan.finisher && <p className="text-xs"><span className="font-medium">Finisher:</span> {plan.finisher}</p>}
            <Button className="w-full" onClick={() => { onUse(planToWorkout(plan, unit)); toast.success("Plan loaded below — update your actual reps and weights as you go."); }}>
              <ClipboardList /> Log this workout
            </Button>
          </div>
        )}

        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); generate(); }}>
          <Input value={request} onChange={(e) => setRequest(e.target.value)} disabled={busy}
            placeholder={plan ? "Change it: e.g. swap squats, only 30 min" : "Anything specific? e.g. legs, 45 min, sore shoulder"} />
          <Button type="submit" variant={plan ? "secondary" : "default"} disabled={busy} className="shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {plan ? "Re-plan" : "Plan my workout"}
          </Button>
        </form>
        {busy && <p className="text-xs text-muted-foreground">{coachName} is putting your session together…</p>}
      </CardContent>
    </Card>
  );
}
