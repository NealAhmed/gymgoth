"use client";
import { useEffect, useRef } from "react";
import { AvatarFace } from "@/components/avatar-face";
import { cn } from "@/lib/utils";

export type ChatMsg = { role: "coach" | "user"; text: string };

/** Chat transcript with the coach's portrait on her bubbles. Scrolls to the newest message. */
export function CoachChat({ messages, coachFace, coachName, typing, children }: {
  messages: ChatMsg[]; coachFace: string | null; coachName: string; typing?: boolean; children?: React.ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, typing]);
  return (
    <div className="space-y-3">
      {messages.map((m, i) => (
        <div key={i} className={cn("flex gap-2", m.role === "user" && "justify-end")}>
          {m.role === "coach" && <AvatarFace src={coachFace} name={coachName} size={36} className="ring-1 ring-violet-500/40" />}
          <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
            m.role === "user" ? "bg-violet-600 text-white" : "border bg-card")}>
            {m.text}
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
      <div ref={end} />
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
