import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "./server";

/** For route handlers: returns the user, or a 401 response to send back. */
export async function routeUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) } as const;
  return { supabase, user: data.user } as const;
}
