// Attach a ready-made avatar image (e.g. one generated in Scenario) to a user's account.
// Usage:
//   node --env-file=.env.local scripts/import-avatar.mjs --email you@example.com --image path/to/portrait.png \
//        --name "Raven" --description "..." [--personality "..."] [--mood happy --image2 path.png ...]
// Mood faces are optional; without them the app shows the portrait for every mood.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
for (const k of ["email", "image", "name", "description"]) {
  if (!args[k]) { console.error(`Missing --${k}`); process.exit(1); }
}

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: list, error: listErr } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (listErr) throw listErr;
const user = list.users.find((u) => u.email?.toLowerCase() === args.email.toLowerCase());
if (!user) { console.error(`No account for ${args.email} — sign up in the app first.`); process.exit(1); }

const path = `${user.id}/avatar/portrait-${Date.now()}.png`;
const { error: upErr } = await admin.storage.from("avatars").upload(path, readFileSync(args.image), { contentType: "image/png" });
if (upErr) throw upErr;

const { error } = await admin.from("avatars").upsert({
  user_id: user.id, name: args.name, description: args.description, personality: args.personality ?? null,
  portrait_path: path, moods: {}, candidates: [], status: "ready", error: null, updated_at: new Date().toISOString(),
}, { onConflict: "user_id" });
if (error) throw error;
console.log(`✓ Avatar "${args.name}" attached to ${args.email}`);
