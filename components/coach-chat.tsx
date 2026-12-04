"use client";
import { useEffect, useRef } from "react";
import { AvatarFace } from "@/components/avatar-face";
import { Markdown } from "@/components/markdown";
import { cn } from "@/lib/utils";

export type ChatMsg = { role: "coach" | "user"; text: string };

/**
 * Chat transcript with the coach's portrait on her bubbles. Scrolls to the newest message.
 * `bottomInset` = px covered at the bottom of the screen (sticky input + nav), so the newest message lands above them.
 */
export function CoachChat({ messages, coachFace, coachName, typing, bottomInset = 0, children }: {
  messages: ChatMsg[]; coachFace: string | null; coachName: string; typing?: boolean; bottomInset?: number; children?: React.ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const lastRole = messages.at(-1)?.role;
  useEffect(() => {
    const visible = window.innerHeight - bottomInset - 80; // minus the header area
    const el = last.current;
    // A long reply from the coach: show it from its first line instead of jumping to its end
    if (!typing && el && lastRole === "coach" && el.offsetHeight > visible) {
      el.style.scrollMarginTop = "16px";
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, typing, bottomInset, lastRole]);
  return (
    <div className="space-y-3">
      {messages.map((m, i) => (
        <div key={i} ref={i === messages.length - 1 ? last : undefined} className={cn("flex gap-2", m.role === "user" && "justify-end")}>
          {m.role === "coach" && <AvatarFace src={coachFace} name={coachName} size={36} className="ring-1 ring-violet-500/40" />}
          <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm",
            m.role === "user" ? "bg-violet-600 text-white whitespace-pre-wrap" : "border bg-card")}>
            {m.role === "coach" ? <Markdown>{m.text}</Markdown> : m.text}
          </div>
        </div>
      ))}
      {typing && (
        <div className="flex gap-2">
          <AvatarFace src={coachFace} name={coachName} size={36} />
          <div className="flex items-center gap-1 rounded-2xl border bg-card px-3 py-2">
            {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 120}ms` }} />)}
          </div>
        </div>
      )}
      {children}
      <div ref={end} style={{ scrollMarginBottom: bottomInset + 12 }} />
    </div>
  );
}

/** Tappable answer chips. */
export function Chips<T extends string | number>({ options, onPick, selected, multi }: {
  options: { value: T; label: string; hint?: string }[]; onPick: (v: T) => void; selected?: T[]; multi?: boolean;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {options.map((o) => {
        const on = selected?.includes(o.value);
        return (
          <button key={String(o.value)} type="button" onClick={() => onPick(o.value)} aria-pressed={multi ? on : undefined}
            className={cn("rounded-2xl border px-3 py-2 text-left text-sm transition",
              on ? "border-violet-500 bg-violet-600 text-white" : "border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20")}>
            <span className="font-medium">{o.label}</span>
            {o.hint && <span className={cn("block text-xs", on ? "text-white/80" : "text-muted-foreground")}>{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
