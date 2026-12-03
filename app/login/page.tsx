import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "@/components/login-form";
import { Button } from "@/components/ui/button";
import { devToolsEnabled, listTestAccounts, onboardedEmails } from "@/lib/dev/test-accounts";

export default function LoginPage() {
  return <LoginForm devPanel={<Suspense><DevPanel /></Suspense>} />;
}

/** DEV ONLY (next dev + local Supabase): quick sign-in and throwaway accounts for testing onboarding. */
async function DevPanel() {
  await connection();
  if (!devToolsEnabled()) return null;
  const accounts = await listTestAccounts();
  const onboarded = await onboardedEmails(accounts);
  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      <p className="text-center text-xs font-medium tracking-wide text-muted-foreground uppercase">🧪 Local testing</p>
      <form action="/api/dev/test-login" method="post">
        <Button type="submit" variant="secondary" className="w-full">Use main test account</Button>
      </form>
      <form action="/api/dev/test-accounts" method="post">
        <input type="hidden" name="action" value="create" />
        <Button type="submit" variant="outline" className="w-full">+ New test user (starts onboarding)</Button>
      </form>
      {accounts.length > 0 && (
        <ul className="space-y-1">
          {accounts.map((a) => (
            <li key={a.email} className="flex items-center gap-1">
              <form action="/api/dev/test-login" method="post" className="flex-1">
                <input type="hidden" name="email" value={a.email} />
                <button className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted">
                  {a.label} <span className="text-xs text-muted-foreground">· {a.email} · {onboarded.has(a.email) ? "onboarded" : "not onboarded"}</span>
                </button>
              </form>
              <form action="/api/dev/test-accounts" method="post">
                <input type="hidden" name="action" value="delete" />
                <input type="hidden" name="email" value={a.email} />
                <button aria-label={`Delete ${a.label}`} className="rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:text-destructive">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <p className="text-center text-xs text-muted-foreground">Saved in .test-accounts.json · local development only</p>
    </div>
  );
}
