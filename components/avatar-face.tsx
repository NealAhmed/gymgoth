/* eslint-disable @next/next/no-img-element -- signed storage URLs change hourly; plain img is simpler than remotePatterns */
import { cn } from "@/lib/utils";
import type { Mood } from "@/lib/types";

const EMOJI: Record<Mood, string> = {
  happy: "😊", proud: "😎", neutral: "🙂", concerned: "😟", disappointed: "😕", excited: "🤩",
};

/** The guide's full, uncropped portrait in a rounded square (portraits are generated square). */
export function AvatarFace({ src, mood = "neutral", name, size = 96, className }: {
  src?: string | null; mood?: Mood | null; name?: string; size?: number; className?: string;
}) {
  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-2xl bg-muted shadow-md", className)}
      style={{ width: size, height: size }}>
      {src
        ? <img src={src} alt={`${name ?? "Coach"} looking ${mood ?? "neutral"}`} className="h-full w-full object-contain" />
        : <span className="flex h-full w-full items-center justify-center" style={{ fontSize: size * 0.55 }}>{EMOJI[mood ?? "neutral"]}</span>}
    </div>
  );
}
