import { requestOrigin } from "@/lib/request-origin";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { devToolsEnabled, listTestAccounts } from "@/lib/dev/test-accounts";

/**
 * DEV ONLY: signs in as a local test account.
 * No `email` → the seeded, already-onboarded account from .env.local (scripts/seed-test-user.mjs).
 * With `email` → one of the saved accounts in .test-accounts.json.
 */
export async function POST(req: Request) {
  const origin = requestOrigin(req);
  if (!devToolsEnabled()) return new NextResponse(null, { status: 404 });

  const email = String((await req.formData()).get("email") ?? "");
  let creds = { email: process.env.TEST_USER_EMAIL, password: process.env.TEST_USER_PASSWORD };
  if (email) creds = (await listTestAccounts()).find((a) => a.email === email) ?? { email: undefined, password: undefined };
  if (!creds.email || !creds.password) return NextResponse.redirect(new URL("/login?error=no-test-user", origin), 303);

  const supabase = await createClient();
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email: creds.email, password: creds.password });
  if (error) return NextResponse.redirect(new URL("/login?error=test-login", origin), 303);
  return NextResponse.redirect(new URL("/", origin), 303);
}
