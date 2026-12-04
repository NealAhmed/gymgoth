import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { UnlockDayButton } from "@/components/lock-day-button";
import { prettyDate } from "@/lib/dates";
import { getSession } from "@/lib/session";

/** Reads ?date= (defaults to today), rejects future dates, and reports whether the day is locked. */
export async function resolveLogDate(sp: Record<string, string | string[] | undefined>) {
  const session = await getSession();
  const raw = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : session.today;
  const date = raw > session.today ? session.today : raw;
  const { data } = await session.supabase.from("days").select("locked_at").eq("user_id", session.user.id).eq("date", date).maybeSingle();
  const isToday = date === session.today;
  return {
    session, date, locked: !!data?.locked_at,
    returnTo: isToday ? "/today" : `/day/${date}`,
    label: isToday ? "Today" : prettyDate(date),
  };
}

export function LockedNotice({ date }: { date: string }) {
  return (
    <div className="space-y-3 py-10 text-center">
      <p className="text-lg font-semibold">🔒 {prettyDate(date)} is locked</p>
      <p className="text-sm text-muted-foreground">Unlock it to make changes, then lock it again for fresh advice.</p>
      <div className="flex justify-center gap-2">
        <UnlockDayButton date={date} />
        <Link href="/today" className={buttonVariants({ variant: "ghost" })}>Back to today</Link>
      </div>
    </div>
  );
}
