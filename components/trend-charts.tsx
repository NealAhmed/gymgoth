"use client";
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";

type Point = { date: string; label: string; kcal: number | null; weight: number | null; avg: number | null };

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };
const GRID = "var(--border)";
const ACCENT = "#a78bfa";  // violet-400 (reads well on dark)
const MUTED = "#737373";

function Tip({ active, payload, label, unit }: { active?: boolean; payload?: { name: string; value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-background px-2.5 py-1.5 text-xs shadow-sm">
      <p className="font-medium">{label}</p>
      {payload.filter((p) => p.value != null).map((p) => <p key={p.name} className="text-muted-foreground">{p.name}: <span className="font-medium text-foreground tabular-nums">{p.value} {unit}</span></p>)}
    </div>
  );
}

export function WeightChart({ data, unit }: { data: Point[]; unit: string }) {
  const has = data.some((d) => d.weight != null);
  if (!has) return <p className="py-8 text-center text-sm text-muted-foreground">No weigh-ins yet.</p>;
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: MUTED }} /> Daily</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4" style={{ background: ACCENT }} /> 7-day average</span>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <ComposedChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={(v) => Number(v).toFixed(0)} />
          <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: GRID }} />
          <Scatter name="Daily" dataKey="weight" fill={MUTED} />
          <Line name="7-day avg" dataKey="avg" stroke={ACCENT} strokeWidth={2} dot={false} connectNulls type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CaloriesChart({ data, target }: { data: Point[]; target: number | null }) {
  if (!data.some((d) => d.kcal)) return <p className="py-8 text-center text-sm text-muted-foreground">No meals logged yet.</p>;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid stroke={GRID} strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip content={<Tip unit="kcal" />} cursor={{ fill: "var(--muted)" }} />
        {target && <ReferenceLine y={target} stroke="var(--foreground)" strokeDasharray="4 4" strokeOpacity={0.5}
          label={{ value: `Target ${target}`, position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} />}
        <Bar name="Calories" dataKey="kcal" fill={ACCENT} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
