"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteMeal, deleteWorkout } from "@/app/actions/log";

export function DeleteButton({ kind, id }: { kind: "meal" | "workout"; id: string }) {
  const [pending, start] = useTransition();
  return (
    <button aria-label={`Delete ${kind}`} disabled={pending} className="p-1 text-muted-foreground hover:text-destructive disabled:opacity-40"
      onClick={() => start(async () => {
        if (!confirm(`Delete this ${kind}?`)) return;
        const r = kind === "meal" ? await deleteMeal(id) : await deleteWorkout(id);
        if (!r.ok) toast.error(r.error);
      })}>
      <Trash2 className="size-4" />
    </button>
  );
}
