import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { addDays, clockInTz, dateInTz, mondayOf } from "@/lib/dates";
import { buildWeeklyReport } from "@/lib/reports";

export const maxDuration = 300;

/**
 * Called hourly by pg_cron (see supabase/cron.sql). For each user whose local time is
 * Monday 07:00 or later and who has no report for last week yet, builds the report.
 * Auth: "Authorization: Bearer <CRON_SECRET>". Add ?force=1 to ignore the Monday/time check.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const force = new URL(req.url).searchParams.get("force") === "1";
  const admin = createAdminClient();
  const { data: profiles } = await admin.from("profiles").select("user_id, timezone").not("onboarded_at", "is", null);

  const results: { userId: string; weekStart: string; status: string }[] = [];
  for (const p of profiles ?? []) {
    const { hour, weekday } = clockInTz(p.timezone);
    if (!force && !(weekday === 1 && hour >= 7)) continue;
    const weekStart = addDays(mondayOf(dateInTz(p.timezone)), -7);
    const { data: existing } = await admin.from("weekly_reports").select("id")
      .eq("user_id", p.user_id).eq("week_start", weekStart).maybeSingle();
    if (existing && !force) continue;
    try {
      await buildWeeklyReport(admin, p.user_id, weekStart);
      results.push({ userId: p.user_id, weekStart, status: "created" });
    } catch (e) {
      console.error("weekly report failed", p.user_id, e);
      results.push({ userId: p.user_id, weekStart, status: "failed" });
    }
  }
  return NextResponse.json({ ran: results.length, results });
}

export const GET = handle;
export const POST = handle;
