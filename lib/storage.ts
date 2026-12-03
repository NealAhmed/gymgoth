import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Signed URLs (1 hour) for private storage paths, keyed by path. */
export async function signedUrls(supabase: SupabaseClient, bucket: string, paths: (string | null | undefined)[]) {
  const clean = [...new Set(paths.filter((p): p is string => !!p))];
  if (!clean.length) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(bucket).createSignedUrls(clean, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl]));
}
