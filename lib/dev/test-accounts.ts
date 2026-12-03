import "server-only";
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUPABASE_URL } from "@/lib/supabase/env";

/**
 * DEV ONLY. Throwaway accounts for testing sign-up and onboarding against the LOCAL Supabase.
 * Credentials are saved in .test-accounts.json (gitignored) so you can sign back in later.
 */
export interface TestAccount { email: string; password: string; label: string; createdAt: string }

const FILE = path.join(process.cwd(), ".test-accounts.json");

/** True only when running `next dev` against a local Supabase. */
export const devToolsEnabled = () =>
  process.env.NODE_ENV !== "production" && /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(SUPABASE_URL);

export async function listTestAccounts(): Promise<TestAccount[]> {
  try { return JSON.parse(await readFile(FILE, "utf8")) as TestAccount[]; } catch { return []; }
}
const saveAll = (list: TestAccount[]) => writeFile(FILE, JSON.stringify(list, null, 2) + "\n");

export async function createTestAccount(): Promise<TestAccount> {
  const list = await listTestAccounts();
  const n = list.reduce((m, a) => Math.max(m, Number(a.email.match(/^new(\d+)@/)?.[1] ?? 0)), 0) + 1;
  const account: TestAccount = {
    email: `new${n}@gymgoth.test`, password: randomBytes(18).toString("base64url"),
    label: `New user #${n}`, createdAt: new Date().toISOString(),
  };
  const { error } = await createAdminClient().auth.admin.createUser({ email: account.email, password: account.password, email_confirm: true });
  if (error) throw error;
  await saveAll([...list, account]);
  return account;
}

export async function deleteTestAccount(email: string) {
  const list = await listTestAccounts();
  if (!list.some((a) => a.email === email)) return;
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data?.users.find((u) => u.email === email);
  if (user) await admin.auth.admin.deleteUser(user.id); // cascades to all their rows
  await saveAll(list.filter((a) => a.email !== email));
}

/** Which saved accounts have finished onboarding (for the login page list). */
export async function onboardedEmails(accounts: TestAccount[]): Promise<Set<string>> {
  if (!accounts.length) return new Set();
  const admin = createAdminClient();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const ids = new Map((data?.users ?? []).filter((u) => accounts.some((a) => a.email === u.email)).map((u) => [u.id, u.email!]));
  if (!ids.size) return new Set();
  const { data: profiles } = await admin.from("profiles").select("user_id, onboarded_at").in("user_id", [...ids.keys()]);
  return new Set((profiles ?? []).filter((p) => p.onboarded_at).map((p) => ids.get(p.user_id)!));
}
