// Creates (or resets) a LOCAL test account with a finished profile, so you can skip sign-up/onboarding.
// Credentials are generated once and stored in .env.local as TEST_USER_EMAIL / TEST_USER_PASSWORD.
// Usage: npm run seed:test-user -- [--image path/to/portrait.png --name "Raven" --description "..." --personality "..."]
import { appendFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) {
  console.error(`Refusing to seed: ${url || "(no URL)"} is not a local Supabase.`);
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);

let email = process.env.TEST_USER_EMAIL;
let password = process.env.TEST_USER_PASSWORD;
if (!email || !password) {
  email = "test@gymgoth.test";
  password = randomBytes(18).toString("base64url");
  appendFileSync(".env.local", `\n# ---- Local test account (dev only; created by scripts/seed-test-user.mjs) ----\nTEST_USER_EMAIL=${email}\nTEST_USER_PASSWORD=${password}\n`);
  console.log("Generated test credentials → saved to .env.local");
}

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// create or reset the user
const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
let user = list.users.find((u) => u.email === email);
if (user) {
  await admin.auth.admin.updateUserById(user.id, { password, email_confirm: true });
} else {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  user = data.user;
}

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

const { error: pErr } = await admin.from("profiles").update({
  display_name: "Tester", height_cm: 178, birth_year: 1995, sex: "male", goal: "lose",
  target_weight_kg: 78, kcal_target: 2200, protein_target_g: 150, weight_unit: "kg",
  timezone: tz, ai_provider: "gemini", ai_compare: false, onboarded_at: new Date().toISOString(),
}).eq("user_id", user.id);
if (pErr) throw pErr;

await admin.from("weights").upsert({ user_id: user.id, date: today, weight_kg: 82.4, source: "manual" }, { onConflict: "user_id,date" });

if (args.image) {
  const path = `${user.id}/avatar/portrait-${Date.now()}.png`;
  const { error: upErr } = await admin.storage.from("avatars").upload(path, readFileSync(args.image), { contentType: "image/png" });
  if (upErr) throw upErr;
  const { error } = await admin.from("avatars").upsert({
    user_id: user.id, name: args.name ?? "Coach", description: args.description ?? "Cartoon health coach",
    personality: args.personality ?? null, portrait_path: path, moods: {}, candidates: [], status: "ready", error: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw error;
  console.log(`Avatar "${args.name ?? "Coach"}" attached.`);
}

console.log(`✓ Test account ready: ${email} (password in .env.local). Use "Use test account" on the login page.`);
