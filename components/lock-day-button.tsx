"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Lock } from "lucide-react";
import { lockDay } from "@/app/actions/day";
import { Button } from "@/components/ui/button";

export function LockDayButton({ date, label = "Lock day & get advice" }: { date: string; label?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button className="w-full h-10" disabled={pending} onClick={() => start(async () => {
      if (!confirm("Lock this day? You won't be able to edit its logs afterwards.")) return;
      const r = await lockDay(date);
      if (!r.ok) toast.error(r.error); else { toast.success("Day locked!"); router.refresh(); }
    })}>
      {pending ? <><Loader2 className="animate-spin" /> Reviewing your day…</> : <><Lock /> {label}</>}
    </Button>
  );
}
