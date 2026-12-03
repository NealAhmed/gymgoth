"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";
import { generateReportNow } from "@/app/actions/day";
import { Button } from "@/components/ui/button";

export function GenerateReportButton() {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button variant="outline" className="w-full" disabled={pending} onClick={() => start(async () => {
      const r = await generateReportNow();
      if (!r.ok) { toast.error(r.error); return; }
      router.push(`/reports/${r.weekStart}`);
    })}>
      {pending ? <><Loader2 className="animate-spin" /> Writing report…</> : <><Sparkles /> Generate last week&apos;s report now</>}
    </Button>
  );
}
