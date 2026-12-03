import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { WeightForm } from "@/components/weight-form";
import { fromKg } from "@/lib/nutrition";
import { LockedNotice, resolveLogDate } from "../shared";

async function WeightContent({ searchParams }: PageProps<"/log/weight">) {
  const { date, locked, returnTo, label, session } = await resolveLogDate(await searchParams);
  if (locked) return <LockedNotice date={date} />;
  const unit = session.profile.weight_unit;
  const { data: existing } = await session.supabase.from("weights").select("weight_kg, body_fat_pct")
    .eq("user_id", session.user.id).eq("date", date).maybeSingle();
  const { data: last } = existing ? { data: null } : await session.supabase.from("weights").select("weight_kg")
    .eq("user_id", session.user.id).lt("date", date).order("date", { ascending: false }).limit(1).maybeSingle();
  const base = existing?.weight_kg ?? last?.weight_kg;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Log weight <span className="text-sm font-normal text-muted-foreground">· {label}</span></h1>
      <WeightForm date={date} returnTo={returnTo} unit={unit} initial={base != null ? fromKg(Number(base), unit) : null}
        initialFat={existing?.body_fat_pct ?? null} />
    </div>
  );
}

export default function WeightPage(props: PageProps<"/log/weight">) {
  return <Suspense fallback={<PageSkeleton />}><WeightContent {...props} /></Suspense>;
}
