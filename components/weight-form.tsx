"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { logWeight } from "@/app/actions/log";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WeightForm({ date, returnTo, unit, initial, initialFat }: {
  date: string; returnTo: string; unit: "kg" | "lb"; initial: number | null; initialFat: number | null;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial?.toFixed(1) ?? "");
  const [fat, setFat] = useState(initialFat?.toString() ?? "");
  const [pending, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await logWeight(date, Number(value), unit, fat ? Number(fat) : null);
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Weight saved");
        router.push(returnTo); router.refresh();
      });
    }}>
      <div className="space-y-1.5">
        <Label>Weight ({unit})</Label>
        <Input autoFocus type="number" inputMode="decimal" step="0.1" required value={value} onChange={(e) => setValue(e.target.value)} className="h-14 text-center text-3xl font-semibold" />
      </div>
      <div className="space-y-1.5">
        <Label>Body fat % (optional)</Label>
        <Input type="number" inputMode="decimal" step="0.1" value={fat} onChange={(e) => setFat(e.target.value)} />
      </div>
      <Button type="submit" className="w-full h-10" disabled={pending || !value}>{pending && <Loader2 className="animate-spin" />} Save</Button>
      <p className="text-center text-xs text-muted-foreground">Tip: weigh in at the same time each morning. Smart scale sync is coming later.</p>
    </form>
  );
}
