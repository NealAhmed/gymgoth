import { cn } from "@/lib/utils";

/** Simple labelled progress bar; turns amber when over target. */
export function StatBar({ label, value, target, unit }: { label: string; value: number; target: number | null; unit: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  const over = target ? value > target * 1.05 : false;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{Math.round(value)}{target ? ` / ${target}` : ""} {unit}</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className={cn("h-2 rounded-full transition-all", over ? "bg-amber-500" : "bg-violet-500")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
