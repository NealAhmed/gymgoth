import { Suspense } from "react";
import Link from "next/link";
import { Brain } from "lucide-react";
import { CoachRoom } from "@/components/coach-room";
import { PageSkeleton } from "@/components/page-skeleton";
import { coachSheet } from "@/lib/ai/persona";
import { getSession } from "@/lib/session";

async function CoachContent() {
  const { supabase, user, avatar, images } = await getSession();
  // Last 50 messages for the screen, oldest first (what she "remembers" is separate — see /coach/memory)
  const [{ data }, sheet] = await Promise.all([
    supabase.from("chat_messages").select("role, content").eq("user_id", user.id).eq("context", "coach")
      .order("created_at", { ascending: false }).limit(50),
    coachSheet(avatar?.name),
  ]);
  const initial = (data ?? []).reverse().map((m) => ({ role: m.role === "user" ? "user" as const : "coach" as const, text: m.content as string }));
  const name = avatar?.name ?? "Coach";
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Talk to {name}</h1>
        <Link href="/coach/memory" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <Brain className="size-3.5" /> What she remembers
        </Link>
      </div>
      <CoachRoom coachName={name} coachFace={images.portrait} initial={initial} greeting={sheet?.greeting || "What's going on?"} />
    </div>
  );
}

export default function CoachPage() {
  return <Suspense fallback={<PageSkeleton />}><CoachContent /></Suspense>;
}
