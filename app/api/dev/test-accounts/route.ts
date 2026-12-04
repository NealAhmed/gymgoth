import { requestOrigin } from "@/lib/request-origin";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createTestAccount, deleteTestAccount, devToolsEnabled } from "@/lib/dev/test-accounts";

/** DEV ONLY: create a fresh test account (and sign in to start onboarding), or delete one. */
export async function POST(req: Request) {
  const origin = requestOrigin(req);
  if (!devToolsEnabled()) return new NextResponse(null, { status: 404 });
  const form = await req.formData();

  if (form.get("action") === "delete") {
    await deleteTestAccount(String(form.get("email") ?? ""));
    return NextResponse.redirect(new URL("/login", origin), 303);
  }

  const account = await createTestAccount();
  const supabase = await createClient();
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error) return NextResponse.redirect(new URL("/login?error=test-login", origin), 303);
  return NextResponse.redirect(new URL("/onboarding", origin), 303);
}
