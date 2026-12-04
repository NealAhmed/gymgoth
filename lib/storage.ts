import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_IS_LOCAL, SUPABASE_PROXY_PATH, SUPABASE_URL } from "@/lib/supabase/env";

/** With a local Supabase, serve images via the app's /supabase proxy so other devices can load them. */
const forBrowser = (url: string) =>
  SUPABASE_IS_LOCAL && url.startsWith(SUPABASE_URL) ? SUPABASE_PROXY_PATH + url.slice(SUPABASE_URL.replace(/\/$/, "").length) : url;

/** Signed URLs (1 hour) for private storage paths, keyed by path. */
export async function signedUrls(supabase: SupabaseClient, bucket: string, paths: (string | null | undefined)[]) {
  const clean = [...new Set(paths.filter((p): p is string => !!p))];
  if (!clean.length) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(clean, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, forBrowser(d.signedUrl!)]));
}
