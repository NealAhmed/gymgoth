"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { saveInterview, type InterviewAnswers } from "@/app/actions/onboarding";
import { Chips, CoachChat, type ChatMsg } from "@/components/coach-chat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { COACH_NAMES } from "@/lib/coach";
import { bmr, fromKg, suggestedKcalTarget, suggestedProteinG, toKg } from "@/lib/nutrition";
import { formatHeight, ftInToCm, type Units } from "@/lib/units";

type A = Partial<InterviewAnswers>;
type StepId = "coach" | "you" | "units" | "goal" | "weight" | "goalWeight" | "height" | "age" | "sex" | "why";

const GOALS = [
  { value: "lose", label: "Lose fat", hint: "Lean out, drop weight" },
  { value: "gain", label: "Build muscle", hint: "Size and strength" },
  { value: "maintain", label: "Recomp / maintain", hint: "Stay the weight, look better" },
] as const;
const SEXES = [
  { value: "female", label: "Female" }, { value: "male", label: "Male" }, { value: "other", label: "Prefer not to say" },
] as const;

const w = (kg: number | null | undefined, u: Units | undefined) => kg == null ? "" : `${Math.round(fromKg(kg, u ?? "kg"))} ${u ?? "kg"}`;

/** What she says at each step, and how the user's answer reads back in the chat. */
const STEPS: { id: StepId; ask: (a: A) => string; said: (a: A) => string }[] = [
  { id: "coach", ask: () => "Hey. I'm going to be your coach — training, food, the honest feedback. First things first: I need a name. Pick the one that fits.",
    said: (a) => a.coachName! },
  { id: "you", ask: (a) => `${a.coachName}. Good choice. And what do I call you?`, said: (a) => a.displayName! },
  { id: "units", ask: (a) => `Nice to meet you, ${a.displayName}. Pounds or kilos? I'll use it for everything.`,
    said: (a) => (a.units === "lb" ? "Pounds" : "Kilos") },
  { id: "goal", ask: () => "So what are we here for?", said: (a) => GOALS.find((g) => g.value === a.goal)!.label },
  { id: "weight", ask: () => "What do you weigh right now? Honest number — nobody sees it but me.", said: (a) => w(a.weightKg, a.units) },
  { id: "goalWeight", ask: (a) => a.goal === "maintain" ? "Is there a weight you want to sit at? Skip if you're happy where you are." : "And where do you want to land?",
    said: (a) => a.goalWeightKg ? w(a.goalWeightKg, a.units) : "Not sure yet" },
  { id: "height", ask: () => "Height?", said: (a) => formatHeight(a.heightCm!, a.units ?? "kg") },
  { id: "age", ask: () => "Birth year? It's for the calorie math, not judgment.", said: (a) => String(a.birthYear) },
  { id: "sex", ask: () => "And biological sex — the calorie formula needs it.", said: (a) => SEXES.find((s) => s.value === a.sex)!.label },
  { id: "why", ask: () => "Last one. What's actually driving this? An event, a feeling, a fresh start — whatever's true. It helps me know when to push.",
    said: (a) => a.motivation || "I'd rather not say" },
];

export function GoalsInterview({ coachFace }: { coachFace: string | null }) {
  const router = useRouter();
  const [a, setA] = useState<A>({});
  const [step, setStep] = useState(0);
  const [typing, setTyping] = useState(false);
  const [saving, startSave] = useTransition();

  const done = step >= STEPS.length;
  const coachName = a.coachName ?? "Your coach";
  const units: Units = a.units ?? "kg";

  function answer(patch: A) {
    setA((prev) => ({ ...prev, ...patch }));
    setStep((s) => s + 1);
    setTyping(true);
    setTimeout(() => setTyping(false), 450);
  }
  function back() { if (step > 0) setStep((s) => s - 1); }

  const messages: ChatMsg[] = [];
  STEPS.slice(0, step).forEach((s) => { messages.push({ role: "coach", text: s.ask(a) }, { role: "user", text: s.said(a) }); });

  const plan = done ? targets(a) : null;
  if (!typing) {
    if (!done) messages.push({ role: "coach", text: STEPS[step].ask(a) });
    else if (plan) messages.push({ role: "coach", text:
      `Alright ${a.displayName}, here's where we start:\n\n• ${plan.kcal} kcal a day\n• ${plan.protein} g protein a day\n\n` +
      `${a.goal === "lose" ? "A steady deficit — enough to move the scale without wrecking your training." : a.goal === "gain" ? "A small surplus so it goes to muscle, not just the waistline." : "Right around maintenance, with protein high so the mirror changes even if the scale doesn't."} ` +
      "We'll adjust as the data comes in. Next I want to hear about where you train." });
  }

  function finish() {
    startSave(async () => {
      const r = await saveInterview({ ...(a as InterviewAnswers), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
      if (!r.ok) { toast.error(r.error); return; }
      router.push("/onboarding/gym");
    });
  }

  const id = STEPS[step]?.id;
  return (
    <div className="space-y-4 pb-4">
      <CoachChat messages={messages} coachFace={coachFace} coachName={coachName} typing={typing}>
        {!typing && (
          <div className="space-y-2 pt-1">
            {id === "coach" && (
              <Chips options={COACH_NAMES.map((c) => ({ value: c.name, label: c.name, hint: c.tagline }))}
                onPick={(n) => answer({ coachName: n })} />
            )}
            {id === "you" && <TextAnswer placeholder="Your first name" onSubmit={(v) => answer({ displayName: v })} />}
            {id === "units" && (
              <Chips options={[{ value: "lb", label: "Pounds (lb)", hint: "ft/in, miles" }, { value: "kg", label: "Kilos (kg)", hint: "cm, km" }]}
                onPick={(u) => answer({ units: u as Units })} />
            )}
            {id === "goal" && <Chips options={GOALS.map((g) => ({ ...g }))} onPick={(g) => answer({ goal: g })} />}
            {id === "weight" && <NumberAnswer suffix={units} min={units === "lb" ? 70 : 30} max={units === "lb" ? 700 : 320}
              onSubmit={(v) => answer({ weightKg: toKg(v, units) })} />}
            {id === "goalWeight" && <NumberAnswer suffix={units} min={units === "lb" ? 70 : 30} max={units === "lb" ? 700 : 320}
              onSubmit={(v) => answer({ goalWeightKg: toKg(v, units) })} onSkip={() => answer({ goalWeightKg: null })} />}
            {id === "height" && <HeightAnswer units={units} onSubmit={(cm) => answer({ heightCm: cm })} />}
            {id === "age" && <NumberAnswer placeholder="e.g. 1995" min={1920} max={new Date().getFullYear() - 13} onSubmit={(v) => answer({ birthYear: v })} />}
            {id === "sex" && <Chips options={SEXES.map((s) => ({ ...s }))} onPick={(s) => answer({ sex: s })} />}
            {id === "why" && <TextAnswer multiline placeholder="In your own words" onSubmit={(v) => answer({ motivation: v })} onSkip={() => answer({ motivation: null })} />}
            {done && (
              <Button className="h-11 w-full" disabled={saving} onClick={finish}>
                {saving && <Loader2 className="animate-spin" />} Lock it in → tell {coachName} about your gym
              </Button>
            )}
          </div>
        )}
      </CoachChat>
      {step > 0 && !saving && (
        <button type="button" onClick={back} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3" /> Change my last answer
        </button>
      )}
    </div>
  );
}

function targets(a: A) {
  if (!a.weightKg || !a.heightCm || !a.birthYear || !a.sex || !a.goal) return null;
  const age = new Date().getFullYear() - a.birthYear;
  // When losing, base protein on the goal weight so it isn't inflated by body fat
  const proteinBase = a.goal === "lose" && a.goalWeightKg ? Math.min(a.weightKg, a.goalWeightKg) : a.weightKg;
  return { kcal: suggestedKcalTarget(bmr(a.weightKg, a.heightCm, age, a.sex), a.goal), protein: suggestedProteinG(proteinBase) };
}

function TextAnswer({ placeholder, onSubmit, onSkip, multiline }: {
  placeholder: string; onSubmit: (v: string) => void; onSkip?: () => void; multiline?: boolean;
}) {
  const [v, setV] = useState("");
  const submit = () => { if (v.trim()) onSubmit(v.trim()); };
  return (
    <div className="space-y-2">
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {multiline
          ? <Textarea autoFocus rows={2} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="flex-1"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
          : <Input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="h-10 flex-1" maxLength={40} />}
        <Button type="submit" size="icon-lg" disabled={!v.trim()} aria-label="Send"><Send /></Button>
      </form>
      {onSkip && <div className="text-right"><Button variant="ghost" size="sm" onClick={onSkip}>Skip</Button></div>}
    </div>
  );
}

function NumberAnswer({ suffix, placeholder, min, max, onSubmit, onSkip }: {
  suffix?: string; placeholder?: string; min: number; max: number; onSubmit: (v: number) => void; onSkip?: () => void;
}) {
  const [v, setV] = useState("");
  const n = Number(v);
  const ok = v !== "" && n >= min && n <= max;
  return (
    <div className="space-y-2">
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (ok) onSubmit(n); }}>
        <div className="relative flex-1">
          <Input autoFocus type="number" inputMode="decimal" step="0.1" value={v} onChange={(e) => setV(e.target.value)}
            placeholder={placeholder} className="h-10 pr-10" aria-label={suffix ? `Value in ${suffix}` : placeholder} />
          {suffix && <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>}
        </div>
        <Button type="submit" size="icon-lg" disabled={!ok} aria-label="Send"><Send /></Button>
      </form>
      {onSkip && <div className="text-right"><Button variant="ghost" size="sm" onClick={onSkip}>Not sure yet</Button></div>}
    </div>
  );
}

function HeightAnswer({ units, onSubmit }: { units: Units; onSubmit: (cm: number) => void }) {
  const [ft, setFt] = useState(""); const [inch, setInch] = useState(""); const [cm, setCm] = useState("");
  const value = units === "lb" ? (ft ? ftInToCm(Number(ft), Number(inch || 0)) : 0) : Number(cm);
  const ok = value >= 120 && value <= 230;
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (ok) onSubmit(value); }}>
      {units === "lb" ? (
        <div className="flex flex-1 gap-2">
          <Unit suffix="ft"><Input autoFocus type="number" inputMode="numeric" value={ft} onChange={(e) => setFt(e.target.value)} className="h-10 pr-8" aria-label="Feet" /></Unit>
          <Unit suffix="in"><Input type="number" inputMode="numeric" min={0} max={11} value={inch} onChange={(e) => setInch(e.target.value)} className="h-10 pr-8" aria-label="Inches" /></Unit>
        </div>
      ) : (
        <Unit suffix="cm"><Input autoFocus type="number" inputMode="numeric" value={cm} onChange={(e) => setCm(e.target.value)} className="h-10 pr-10" aria-label="Centimetres" /></Unit>
      )}
      <Button type="submit" size="icon-lg" disabled={!ok} aria-label="Send"><Send /></Button>
    </form>
  );
}

function Unit({ suffix, children }: { suffix: string; children: React.ReactNode }) {
  return (
    <div className="relative flex-1">
      {children}
      <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>
    </div>
  );
}
