"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Lock, LockOpen, RefreshCw } from "lucide-react";
import { lockDay, unlockDay } from "@/app/actions/day";
import { Button } from "@/components/ui/button";

export function LockDayButton({ date, label = "Lock day & get advice" }: { date: string; label?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button className="w-full h-10" disabled={pending} onClick={() => start(async () => {
      const r = await lockDay(date);
      if (!r.ok) toast.error(r.error); else { toast.success("Day locked!"); router.refresh(); }
    })}>
      {pending ? <><Loader2 className="animate-spin" /> Reviewing your day…</> : <><Lock /> {label}</>}
    </Button>
  );
}

/** Re-runs the coach's advice on a locked day without unlocking it. */
export function RerunAdviceButton({ date }: { date: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button variant="secondary" className="flex-1" disabled={pending} onClick={() => start(async () => {
      const r = await lockDay(date);
      if (!r.ok) toast.error(r.error); else { toast.success("Fresh take ready"); router.refresh(); }
    })}>
      {pending ? <><Loader2 className="animate-spin" /> Re-reading…</> : <><RefreshCw /> Re-run advice</>}
    </Button>
  );
}

/** Unlocks a day so it can be edited; lock it again afterwards for updated advice. */
export function UnlockDayButton({ date, className }: { date: string; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button variant="outline" className={className} disabled={pending} onClick={() => start(async () => {
      const r = await unlockDay(date);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Unlocked — make your changes, then lock it again for new advice.");
      router.refresh();
    })}>
      {pending ? <Loader2 className="animate-spin" /> : <LockOpen />} Unlock & edit
    </Button>
  );
}
