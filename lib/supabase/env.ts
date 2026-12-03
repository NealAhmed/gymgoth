export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// Newer Supabase projects call this the "publishable" key; older ones the "anon" key.
export const SUPABASE_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
