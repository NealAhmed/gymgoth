"use client";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Send, Trash2 } from "lucide-react";
import { clearCoachChat, sendCoachMessage } from "@/app/actions/coach";
import { Chips, CoachChat, type ChatMsg } from "@/components/coach-chat";
import { PENDING_KEY } from "@/components/quick-chat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const STARTERS = ["How am I doing this week?", "What should I eat tonight?", "I don't feel like training today", "What are you listening to?"];

/** Open-ended chat with the coach. History comes from the server; new turns are added optimistically. */
export function CoachRoom({ coachName, coachFace, initial, greeting }: {
  coachName: string; coachFace: string | null; initial: ChatMsg[]; greeting: string;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>(initial);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();

  // A message typed on the home screen: send it once, as soon as the chat opens
  useEffect(() => {
    const msg = sessionStorage.getItem(PENDING_KEY);
    if (!msg) return;
    sessionStorage.removeItem(PENDING_KEY);
    send(msg);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  function send(raw: string) {
    const msg = raw.trim();
    if (!msg || pending) return;
    setText("");
    setMessages((m) => [...m, { role: "user", text: msg }]);
    start(async () => {
      const r = await sendCoachMessage(msg);
      if (!r.ok) {
        toast.error(r.error);
        setMessages((m) => m.slice(0, -1)); // take back the unsent message
        setText(msg);
        return;
      }
      setMessages((m) => [...m, { role: "coach", text: r.reply }]);
    });
  }

  function clear() {
    if (!confirm(`Clear your chat with ${coachName}? The messages can't be recovered. What she's committed to memory stays (you can edit that under "What she remembers").`)) return;
    start(async () => {
      const r = await clearCoachChat();
      if (r.ok) setMessages([]); else toast.error("Couldn't clear the chat.");
    });
  }

  return (
    <div className="space-y-4">
      {/* bottomInset: the sticky message box (~56px, 80px above the bottom) sits over the end of the chat */}
      <CoachChat coachFace={coachFace} coachName={coachName} typing={pending && messages.at(-1)?.role === "user"} bottomInset={150}
        messages={[{ role: "coach", text: greeting }, ...messages]}>
        {messages.length === 0 && !pending && <Chips options={STARTERS.map((s) => ({ value: s, label: s }))} onPick={send} />}
      </CoachChat>

      <form className="sticky bottom-20 flex items-end gap-2 rounded-2xl border bg-background/95 p-2 backdrop-blur"
        onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <Textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${coachName}…`} maxLength={2000}
          className="max-h-32 min-h-9 flex-1 resize-none border-0 shadow-none focus-visible:ring-0"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
        <Button type="submit" size="icon" disabled={pending || !text.trim()} aria-label="Send"><Send /></Button>
      </form>

      {messages.length > 0 && (
        <div className="text-center">
          <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={pending} onClick={clear}><Trash2 /> Clear chat</Button>
        </div>
      )}
    </div>
  );
}
