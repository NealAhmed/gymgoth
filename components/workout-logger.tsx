"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, History, Loader2, MessageCircle, Plus, Sparkles, Trash2, X } from "lucide-react";
import { lastWorkoutLike, parseWorkoutText, saveWorkouts, type WorkoutInput } from "@/app/actions/log";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CoachNudge, WorkoutPlanner } from "@/components/workout-planner";
import { distanceUnit, fromKm, round, toKm } from "@/lib/units";

const TYPES = ["gym", "run", "walk", "cycle", "swim", "sport", "yoga", "other"] as const;
const CARDIO = new Set(["run", "walk", "cycle", "swim"]);
const blank = (unit: "kg" | "lb"): WorkoutInput => ({ type: "gym", name: "", duration_min: null, intensity: 3, distance_km: null, notes: null, sets: [{ exercise: "", reps: null, weight: null, unit }] });
const numOrNull = (v: string) => (v === "" ? null : Number(v));

export function WorkoutLogger({ date, returnTo, unit, recent, planner }: {
  date: string; returnTo: string; unit: "kg" | "lb"; recent: string[];
  planner: Omit<React.ComponentProps<typeof WorkoutPlanner>, "onUse" | "onManual" | "date" | "unit"> & { nudge: string };
}) {
  const { nudge, ...plannerProps } = planner;
  const router = useRouter();
  const [list, setList] = useState<WorkoutInput[]>([blank(unit)]);
  const [describe, setDescribe] = useState("");
  const [parsing, startParse] = useTransition();
  const [saving, startSave] = useTransition();
  const [filled, setFilled] = useState(false); // true right after "Fill in for me", until edited
  // "coach": ask her for a routine; "manual": describe it / fill in the form yourself
  const [mode, setMode] = useState<"coach" | "manual">("coach");
  const [fromPlan, setFromPlan] = useState(false); // the form shows under her plan once you use it

  const update = (i: number, patch: Partial<WorkoutInput>) => { setFilled(false); setList((l) => l.map((w, j) => (j === i ? { ...w, ...patch } : w))); };
  const updateSet = (i: number, s: number, patch: Partial<WorkoutInput["sets"][number]>) =>
    update(i, { sets: list[i].sets.map((x, k) => (k === s ? { ...x, ...patch } : x)) });

  function parse() {
    startParse(async () => {
      const r = await parseWorkoutText(describe);
      if (!r.ok) { toast.error(r.error); return; }
      if (!r.data.workouts.length) { toast.error("I couldn't find any exercise in that."); return; }
      setList(r.data.workouts.map((w) => ({ ...w, intensity: w.intensity ?? 3 })));
      setFilled(true);
    });
  }

  async function repeat(name: string) {
    const last = await lastWorkoutLike(name);
    if (!last) return;
    setList([{
      type: last.type, name: last.name, duration_min: last.duration_min, intensity: last.intensity ?? 3,
      distance_km: last.distance_km, notes: null,
      sets: (last.workout_sets ?? []).sort((a, b) => a.set_no - b.set_no).map((s) => ({ exercise: s.exercise, reps: s.reps, weight: s.weight, unit: s.unit as "kg" | "lb" })),
    }]);
  }

  function save() {
    const clean = list
      .map((w) => ({ ...w, name: w.name.trim() || w.type, sets: w.type === "gym" ? w.sets.filter((s) => s.exercise.trim()) : [] }))
      .filter((w) => w.duration_min || w.sets.length || w.distance_km);
    if (!clean.length) { toast.error("Add a duration, distance or at least one set."); return; }
    startSave(async () => {
      const r = await saveWorkouts(date, clean);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Workout logged 💪");
      router.push(returnTo); router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <CoachNudge coachName={planner.coachName} coachFace={planner.coachFace} text={nudge} />

      {mode === "coach" ? (
        <WorkoutPlanner {...plannerProps} date={date} unit={unit}
          onUse={(w) => { setList([w]); setFromPlan(true); }}
          onManual={() => { setMode("manual"); setFromPlan(false); setList([blank(unit)]); }} />
      ) : (
        <button type="button" onClick={() => setMode("coach")} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <MessageCircle className="size-3.5" /> Ask {planner.coachName} for a routine instead
        </button>
      )}

      {(mode === "manual" || fromPlan) && <>
      {mode === "manual" && <Card>
        <CardContent className="space-y-2">
          <Label className="flex items-center gap-1.5"><Sparkles className="size-4 text-violet-400" /> Just describe it</Label>
          <Textarea rows={2} value={describe} onChange={(e) => setDescribe(e.target.value)} placeholder={unit === "lb" ? "e.g. bench 3x8 at 185, incline DB 3x10 at 60, then 20 min incline walk" : "e.g. bench 3x8 at 80kg, incline DB 3x10 at 30, then 20 min incline walk"} />
          <Button variant="secondary" className="w-full" disabled={parsing || describe.trim().length < 4} onClick={parse}>
            {parsing ? <Loader2 className="animate-spin" /> : <Sparkles />} Fill in for me
          </Button>
          {parsing && <p className="text-xs text-muted-foreground">{planner.coachName} is reading that… (can take a few seconds when Gemini is busy)</p>}
          {filled && !parsing && (
            <div className="space-y-2 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3">
              <p className="text-xs font-medium">Here&apos;s what I got — not saved yet:</p>
              <ul className="space-y-1 text-sm">
                {list.map((w, i) => (
                  <li key={i}>
                    <span className="font-medium">{w.name || w.type}</span>{" "}
                    <span className="text-muted-foreground">
                      {[w.duration_min && `${w.duration_min} min`, w.distance_km && `${round(fromKm(w.distance_km, unit), 2)} ${distanceUnit(unit)}`,
                        w.sets.filter((s) => s.exercise).length && `${w.sets.filter((s) => s.exercise).length} sets`].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <Button className="flex-1" disabled={saving} onClick={save}>{saving && <Loader2 className="animate-spin" />} Save it</Button>
                <Button variant="outline" onClick={() => document.getElementById("workout-form")?.scrollIntoView({ behavior: "smooth" })}>Edit first</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>}

      <div id="workout-form" className="scroll-mt-4" />
      {recent.length > 0 && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1 text-xs text-muted-foreground"><History className="size-3" /> Repeat a recent session</p>
          <div className="flex flex-wrap gap-1.5">
            {recent.map((n) => <button key={n} onClick={() => repeat(n)} className="rounded-full border bg-background px-3 py-1 text-xs hover:bg-muted">{n}</button>)}
          </div>
        </div>
      )}

      {list.map((w, i) => (
        <Card key={i}>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <select value={w.type} onChange={(e) => update(i, { type: e.target.value })} className="h-8 rounded-lg border bg-transparent px-2 text-sm capitalize">
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <Input placeholder={w.type === "gym" ? "e.g. Push day" : "Name (optional)"} value={w.name} onChange={(e) => update(i, { name: e.target.value })} />
              {list.length > 1 && <Button variant="ghost" size="icon" onClick={() => setList(list.filter((_, j) => j !== i))} aria-label="Remove activity"><Trash2 /></Button>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1"><Label className="text-xs">Minutes</Label>
                <Input type="number" inputMode="numeric" value={w.duration_min ?? ""} onChange={(e) => update(i, { duration_min: numOrNull(e.target.value) })} /></div>
              {CARDIO.has(w.type) && <div className="space-y-1"><Label className="text-xs">Distance {distanceUnit(unit)}</Label>
                <Input type="number" inputMode="decimal" step="0.01" value={w.distance_km == null ? "" : round(fromKm(w.distance_km, unit), 2)}
                  onChange={(e) => { const v = numOrNull(e.target.value); update(i, { distance_km: v == null ? null : toKm(v, unit) }); }} /></div>}
              <div className="col-span-1 space-y-1"><Label className="text-xs">Effort {w.intensity}/5</Label>
                <input type="range" min={1} max={5} value={w.intensity} onChange={(e) => update(i, { intensity: Number(e.target.value) })} className="w-full accent-violet-500" /></div>
            </div>

            {w.type === "gym" && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-[1fr_3.5rem_4rem_3.5rem] gap-1 text-xs text-muted-foreground"><span>Exercise</span><span>Reps</span><span>Weight ({unit})</span><span /></div>
                {w.sets.map((s, k) => (
                  <div key={k} className="grid grid-cols-[1fr_3.5rem_4rem_3.5rem] items-center gap-1">
                    <Input className="h-8" placeholder="Bench press" value={s.exercise} onChange={(e) => updateSet(i, k, { exercise: e.target.value })} />
                    <Input className="h-8 px-1.5" type="number" inputMode="numeric" value={s.reps ?? ""} onChange={(e) => updateSet(i, k, { reps: numOrNull(e.target.value) })} />
                    <Input className="h-8 px-1.5" type="number" inputMode="decimal" step="0.5" value={s.weight ?? ""} onChange={(e) => updateSet(i, k, { weight: numOrNull(e.target.value), unit })} />
                    <div className="flex">
                      <button aria-label="Duplicate set" className="p-1 text-muted-foreground" onClick={() => update(i, { sets: [...w.sets.slice(0, k + 1), { ...s }, ...w.sets.slice(k + 1)] })}><Copy className="size-4" /></button>
                      <button aria-label="Remove set" className="p-1 text-muted-foreground" onClick={() => update(i, { sets: w.sets.filter((_, x) => x !== k) })}><X className="size-4" /></button>
                    </div>
                  </div>
                ))}
                <Button variant="ghost" size="sm" onClick={() => update(i, { sets: [...w.sets, { exercise: "", reps: null, weight: null, unit }] })}><Plus /> Add exercise</Button>
              </div>
            )}
            <Input placeholder="Notes (optional)" value={w.notes ?? ""} onChange={(e) => update(i, { notes: e.target.value || null })} />
          </CardContent>
        </Card>
      ))}

      <Button variant="outline" className="w-full" onClick={() => setList([...list, blank(unit)])}><Plus /> Add another activity</Button>
      <Button className="w-full h-10" disabled={saving} onClick={save}>{saving && <Loader2 className="animate-spin" />} Save workout</Button>
      </>}
    </div>
  );
}
