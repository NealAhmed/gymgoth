export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// Newer Supabase projects call this the "publishable" key; older ones the "anon" key.
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * A local Supabase (127.0.0.1) is only reachable from this PC. So browsers (e.g. your phone) reach it
 * through the app itself at /supabase/* (see the rewrite in next.config.ts). Cloud Supabase is used directly.
 */
export const SUPABASE_IS_LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(SUPABASE_URL ?? "");
export const SUPABASE_PROXY_PATH = "/supabase";

/** Same cookie name everywhere, whichever URL the client used (defaults derive it from the hostname). */
export const AUTH_COOKIE_NAME = `sb-${new URL(SUPABASE_URL ?? "http://x").hostname.split(".")[0]}-auth-token`;
