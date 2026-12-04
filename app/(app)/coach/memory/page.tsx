import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ForgetButton } from "@/components/forget-button";
import { PageSkeleton } from "@/components/page-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { coachMemories } from "@/lib/ai/persona";
import { COMPACT_AT } from "@/lib/ai/memory";
import { getSession } from "@/lib/session";

async function MemoryContent() {
  const { supabase, user, avatar } = await getSession();
  const name = avatar?.name ?? "Your coach";
  const [memories, { data: state }, { count }] = await Promise.all([
    coachMemories(supabase, user.id),
    supabase.from("coach_state").select("summary, updated_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("context", "coach").eq("compacted", false),
  ]);
  return (
    <div className="space-y-4">
      <Link href="/coach" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back to chat</Link>
      <h1 className="text-xl font-semibold">What {name} remembers</h1>
      <p className="text-sm text-muted-foreground">
        Every {COMPACT_AT} messages, {name} decides what&apos;s worth remembering for good. She uses these everywhere: chat, daily advice, plans and reports.
        {" "}{count ?? 0}/{COMPACT_AT} messages until her next memory pass.
      </p>

      <Card>
        <CardHeader><CardTitle className="text-base">About you</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {memories.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet. Talk to her.</p>}
          {memories.map((m) => (
            <div key={m.id} className="flex items-start gap-2 border-b pb-2 text-sm last:border-0 last:pb-0">
              <p className="flex-1">{m.fact}</p>
              <ForgetButton id={m.id} />
            </div>
          ))}
        </CardContent>
      </Card>

      {state?.summary && (
        <Card>
          <CardHeader><CardTitle className="text-base">Your conversations so far</CardTitle></CardHeader>
          <CardContent><p className="whitespace-pre-wrap text-sm text-muted-foreground">{state.summary}</p></CardContent>
        </Card>
      )}
    </div>
  );
}

export default function MemoryPage() {
  return <Suspense fallback={<PageSkeleton />}><MemoryContent /></Suspense>;
}
