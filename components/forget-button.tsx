"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, X } from "lucide-react";
import { forgetMemory } from "@/app/actions/coach";

export function ForgetButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" aria-label="Forget this" disabled={pending} className="p-1 text-muted-foreground hover:text-foreground"
      onClick={() => start(async () => {
        const r = await forgetMemory(id);
        if (r.ok) router.refresh(); else toast.error("Couldn't forget that.");
      })}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
    </button>
  );
}
