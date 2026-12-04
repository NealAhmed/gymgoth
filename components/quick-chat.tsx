"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Hand-off key: the Chat tab sends this message as soon as it opens. */
export const PENDING_KEY = "gymgoth:pending-coach-message";

/** Message box on the home screen. Sending opens the Chat tab, which sends it to the coach. */
export function QuickChat({ coachName }: { coachName: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  return (
    <form className="flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-3"
      onSubmit={(e) => {
        e.preventDefault();
        const msg = text.trim();
        if (!msg) return;
        sessionStorage.setItem(PENDING_KEY, msg);
        setText(""); // pages keep their state when you tab back, so empty the box now
        router.push("/coach");
      }}>
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${coachName}…`} maxLength={2000}
        className="h-9 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent" />
      <Button type="submit" size="icon" disabled={!text.trim()} aria-label={`Send to ${coachName}`}><Send /></Button>
    </form>
  );
}
