"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Check, Loader2, Send } from "lucide-react";
import { saveGymProfile, type GymInput } from "@/app/actions/gym";
import { EQUIPMENT } from "@/lib/coach";
import { completeOnboarding } from "@/app/actions/onboarding";
import { Chips, CoachChat, type ChatMsg } from "@/components/coach-chat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { GymProfile } from "@/lib/data";

type A = Partial<GymInput>;
type StepId = "setting" | "equipment" | "experience" | "days" | "length" | "limits" | "prefs";

const SETTINGS = [
  { value: "commercial", label: "Commercial gym", hint: "Full floor, racks, machines" },
  { value: "home", label: "Home gym", hint: "Your own setup" },
  { value: "hotel", label: "Hotel / apartment gym", hint: "Dumbbells and a few machines" },
  { value: "bodyweight", label: "No gym", hint: "Bodyweight, anywhere" },
] as const;
const EXPERIENCE = [
  { value: "beginner", label: "New to lifting", hint: "Under 6 months" },
  { value: "intermediate", label: "Some experience", hint: "6 months – 2 years" },
  { value: "advanced", label: "Experienced", hint: "2+ years, know my numbers" },
] as const;
/** Sensible starting picks for each setting (the user can untick). */
const DEFAULT_KIT: Record<GymInput["setting"], string[]> = {
  commercial: [...EQUIPMENT],
  home: ["Dumbbells", "Adjustable bench"],
  hotel: ["Dumbbells", "Cardio (treadmill, bike, rower)"],
  bodyweight: [],
};

const label = <T extends { value: string; label: string }>(list: readonly T[], v?: string | null) => list.find((x) => x.value === v)?.label ?? "";

const STEPS: { id: StepId; ask: (a: A, coach: string, user: string | null) => string; said: (a: A) => string; skip?: (a: A) => boolean }[] = [
  { id: "setting", ask: (_a, _c, user) => `Now the fun part${user ? `, ${user}` : ""}. Where are you training?`, said: (a) => label(SETTINGS, a.setting) },
  { id: "equipment", ask: () => "What do you have to work with? Tap everything that applies.",
    said: (a) => a.equipment?.length ? a.equipment.join(", ") : "Nothing — bodyweight only", skip: (a) => a.setting === "bodyweight" },
  { id: "experience", ask: () => "How long have you been lifting? No ego here.", said: (a) => label(EXPERIENCE, a.experience) },
  { id: "days", ask: () => "How many days a week can you realistically train? Realistically.", said: (a) => `${a.days_per_week} days` },
  { id: "length", ask: () => "And how long per session?", said: (a) => `${a.session_min} min` },
  { id: "limits", ask: () => "Any injuries, or moves I should keep you away from?", said: (a) => a.limitations || "Nothing — I'm good" },
  { id: "prefs", ask: () => "Anything you love, hate, or want to focus on? Glutes, arms, a deadlift PR, no burpees ever…", said: (a) => a.preferences || "Surprise me" },
];

export function GymInterview({ coachName, coachFace, userName, initial, onboarding }: {
  coachName: string; coachFace: string | null; userName: string | null; initial: GymProfile | null; onboarding?: boolean;
}) {
  const router = useRouter();
  const [a, setA] = useState<A>({});
  const [step, setStep] = useState(0);
  const [kit, setKit] = useState<string[]>([]);
  const [typing, setTyping] = useState(false);
  const [saving, startSave] = useTransition();

  // Steps that don't apply (equipment when there's no gym) are skipped
  const nextIndex = (from: number, next: A) => {
    let i = from + 1;
    while (STEPS[i]?.skip?.(next)) i++;
    return i;
  };
  function answer(patch: A) {
    const next = { ...a, ...patch, ...(patch.setting === "bodyweight" ? { equipment: [] } : {}) };
    setA(next);
    if (patch.setting) setKit(DEFAULT_KIT[patch.setting]);
    setStep(nextIndex(step, next));
    setTyping(true);
    setTimeout(() => setTyping(false), 450);
  }
  function back() {
    let i = step - 1;
    while (i > 0 && STEPS[i]?.skip?.(a)) i--;
    setStep(Math.max(0, i));
  }

  const done = step >= STEPS.length;
  const messages: ChatMsg[] = [];
  if (initial) messages.push({ role: "coach", text: `I've got your current setup on file (${label(SETTINGS, initial.setting).toLowerCase()}). Let's update it.` });
  STEPS.slice(0, step).forEach((s) => {
    if (s.skip?.(a)) return;
    messages.push({ role: "coach", text: s.ask(a, coachName, userName) }, { role: "user", text: s.said(a) });
  });
  if (!typing) {
    if (!done) messages.push({ role: "coach", text: STEPS[step].ask(a, coachName, userName) });
    else messages.push({ role: "coach", text: `Got it. ${a.days_per_week} days, ${a.session_min} minutes, ${a.setting === "bodyweight" ? "no equipment" : "with what you've got"}. Whenever you're at the gym, hit "Plan my workout" on the Workout tab and I'll build the session.` });
  }

  function save() {
    startSave(async () => {
      const r = await saveGymProfile({
        setting: a.setting!, equipment: a.equipment ?? [], days_per_week: a.days_per_week ?? null, session_min: a.session_min ?? null,
        experience: a.experience ?? null, limitations: a.limitations ?? null, preferences: a.preferences ?? null,
      });
      if (!r.ok) { toast.error(r.error); return; }
      if (onboarding) await completeOnboarding();
      else { toast.success("Gym setup saved"); router.push("/log/workout"); router.refresh(); }
    });
  }

  const id = STEPS[step]?.id;
  return (
    <div className="space-y-4 pb-4">
      <CoachChat messages={messages} coachFace={coachFace} coachName={coachName} typing={typing}>
        {!typing && (
          <div className="space-y-2 pt-1">
            {id === "setting" && <Chips options={SETTINGS.map((s) => ({ ...s }))} onPick={(s) => answer({ setting: s })} />}
            {id === "equipment" && (
              <>
                <Chips multi options={EQUIPMENT.map((e) => ({ value: e, label: e }))} selected={kit}
                  onPick={(e) => setKit((k) => k.includes(e) ? k.filter((x) => x !== e) : [...k, e])} />
                <div className="text-right"><Button onClick={() => answer({ equipment: kit })}><Check /> That&apos;s it</Button></div>
              </>
            )}
            {id === "experience" && <Chips options={EXPERIENCE.map((e) => ({ ...e }))} onPick={(e) => answer({ experience: e })} />}
            {id === "days" && <Chips options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: `${n} days` }))} onPick={(n) => answer({ days_per_week: n })} />}
            {id === "length" && <Chips options={[30, 45, 60, 75, 90].map((n) => ({ value: n, label: `${n} min` }))} onPick={(n) => answer({ session_min: n })} />}
            {id === "limits" && <FreeText placeholder="e.g. bad left knee, no overhead pressing" skipLabel="Nothing" onSubmit={(v) => answer({ limitations: v })} />}
            {id === "prefs" && <FreeText placeholder="e.g. love deadlifts, hate lunges, want bigger shoulders" skipLabel="Surprise me" onSubmit={(v) => answer({ preferences: v })} />}
            {done && (
              <Button className="h-11 w-full" disabled={saving} onClick={save}>
                {saving && <Loader2 className="animate-spin" />} {onboarding ? "Save & finish" : "Save my gym"}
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

function FreeText({ placeholder, skipLabel, onSubmit }: { placeholder: string; skipLabel: string; onSubmit: (v: string | null) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="space-y-2">
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim()); }}>
        <Textarea autoFocus rows={2} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="flex-1" maxLength={500}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && v.trim()) { e.preventDefault(); onSubmit(v.trim()); } }} />
        <Button type="submit" size="icon-lg" disabled={!v.trim()} aria-label="Send"><Send /></Button>
      </form>
      <div className="text-right"><Button variant="ghost" size="sm" onClick={() => onSubmit(null)}>{skipLabel}</Button></div>
    </div>
  );
}
