"use client";
import { useState } from "react";
import { saveProfile } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fromKg } from "@/lib/nutrition";
import { cmToFtIn } from "@/lib/units";
import { Textarea } from "@/components/ui/textarea";
import type { Profile } from "@/lib/types";

const selectCls = "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

export function ProfileForm({ profile, onboarding = false }: { profile: Profile; onboarding?: boolean }) {
  const [unit, setUnit] = useState<"kg" | "lb">(profile.weight_unit);
  const tw = profile.target_weight_kg ? Math.round(fromKg(Number(profile.target_weight_kg), unit) * 10) / 10 : "";
  const ftIn = profile.height_cm ? cmToFtIn(Number(profile.height_cm)) : null;

  return (
    <form action={saveProfile} className="space-y-4" onSubmit={(e) => {
      // Always save the device timezone so "today" and the Monday report follow you when you travel
      const input = e.currentTarget.elements.namedItem("timezone") as HTMLInputElement;
      input.value = Intl.DateTimeFormat().resolvedOptions().timeZone || input.value;
    }}>
      <input type="hidden" name="onboarding" value={onboarding ? "1" : "0"} />
      <input type="hidden" name="timezone" defaultValue={profile.timezone} />
      <Field label="Your name"><Input name="display_name" defaultValue={profile.display_name ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-3">
        {unit === "lb" ? (
          <Field label="Height (ft / in)">
            <div className="flex gap-2">
              <Input name="height_ft" type="number" min="3" max="8" required defaultValue={ftIn?.ft ?? ""} aria-label="Feet" />
              <Input name="height_in" type="number" min="0" max="11" defaultValue={ftIn?.in ?? ""} aria-label="Inches" />
            </div>
          </Field>
        ) : (
          <Field label="Height (cm)"><Input name="height_cm" type="number" step="0.1" required defaultValue={profile.height_cm ?? ""} /></Field>
        )}
        <Field label="Birth year"><Input name="birth_year" type="number" min="1920" max="2015" required defaultValue={profile.birth_year ?? ""} /></Field>
        <Field label="Sex (for calorie math)">
          <select name="sex" className={selectCls} defaultValue={profile.sex ?? "male"}>
            <option value="male">Male</option><option value="female">Female</option><option value="other">Other / prefer not to say</option>
          </select>
        </Field>
        <Field label="Units">
          <select name="weight_unit" className={selectCls} value={unit} onChange={(e) => setUnit(e.target.value as "kg" | "lb")}>
            <option value="lb">US (lb, ft/in, mi)</option><option value="kg">Metric (kg, cm, km)</option>
          </select>
        </Field>
        {onboarding && <Field label={`Current weight (${unit})`}><Input name="current_weight" type="number" step="0.1" required /></Field>}
        <Field label={`Target weight (${unit})`}><Input name="target_weight" type="number" step="0.1" defaultValue={tw} /></Field>
      </div>
      <Field label="Goal">
        <select name="goal" className={selectCls} defaultValue={profile.goal}>
          <option value="lose">Lose fat</option><option value="maintain">Maintain / recomp</option><option value="gain">Build muscle / gain</option>
        </select>
      </Field>
      <Field label="What's driving you" hint="Your coach uses this to know when to push.">
        <Textarea name="motivation" rows={2} maxLength={500} defaultValue={profile.motivation ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Daily calories" hint={onboarding ? "Leave blank to calculate" : undefined}>
          <Input name="kcal_target" type="number" defaultValue={onboarding ? "" : profile.kcal_target ?? ""} />
        </Field>
        <Field label="Protein (g)" hint={onboarding ? "Leave blank to calculate" : undefined}>
          <Input name="protein_target_g" type="number" defaultValue={onboarding ? "" : profile.protein_target_g ?? ""} />
        </Field>
      </div>
      {!onboarding && (
        <div className="space-y-3 rounded-lg border p-3">
          <Field label="AI model">
            <select name="ai_provider" className={selectCls} defaultValue={profile.ai_provider}>
              <option value="claude">Claude (Anthropic)</option><option value="gemini">Gemini (Google)</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="ai_compare" defaultChecked={profile.ai_compare} className="size-4" />
            Compare both models on meal estimates
          </label>
          <p className="text-xs text-muted-foreground">Timezone: {profile.timezone} (updates from this device on save)</p>
        </div>
      )}
      <Button type="submit" className="w-full h-10">{onboarding ? "Next: create your guide →" : "Save settings"}</Button>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
