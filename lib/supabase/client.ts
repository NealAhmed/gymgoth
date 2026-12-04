"use client";
import { createBrowserClient } from "@supabase/ssr";
import { AUTH_COOKIE_NAME, SUPABASE_IS_LOCAL, SUPABASE_PROXY_PATH, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "./env";

export function createClient() {
  const url = SUPABASE_IS_LOCAL && typeof window !== "undefined" ? `${window.location.origin}${SUPABASE_PROXY_PATH}` : SUPABASE_URL;
  return createBrowserClient(url, SUPABASE_PUBLIC_KEY, { cookieOptions: { name: AUTH_COOKIE_NAME } });
}
