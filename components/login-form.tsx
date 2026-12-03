"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({ devPanel }: { devPanel?: React.ReactNode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // Created on demand (not during render) so the page still builds/prerenders before keys are set
  const supabase = { get auth() { return createClient().auth; } };

  async function withPassword(mode: "in" | "up") {
    setBusy(true);
    const { error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (error) return toast.error(error.message);
    const { data } = await supabase.auth.getSession();
    if (!data.session) return toast.success("Check your email to confirm your account.");
    router.replace("/");
    router.refresh();
  }

  async function magicLink() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    setBusy(false);
    if (error) toast.error(error.message); else toast.success("Magic link sent — open it on this device.");
  }

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">🦇 Gym Goth</CardTitle>
          <CardDescription>Sign in. Your coach is waiting.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); withPassword("in"); }}>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full h-10" disabled={busy || !email || !password}>Sign in</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={busy || !email || password.length < 8} onClick={() => withPassword("up")}>Create account</Button>
              <Button type="button" variant="ghost" disabled={busy || !email} onClick={magicLink}>Email me a link</Button>
            </div>
          </form>
          {devPanel}
        </CardContent>
      </Card>
    </main>
  );
}
