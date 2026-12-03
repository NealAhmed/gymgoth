"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AvatarFace } from "@/components/avatar-face";
import { cn } from "@/lib/utils";
import { MOODS, type Avatar, type Mood } from "@/lib/types";

type Images = { portrait: string | null; moods: Partial<Record<Mood, string>> };
type Stage = "describe" | "generating" | "choose" | "moods" | "done";

const EXAMPLES = [
  "A cheerful round avocado with tiny muscular arms, a red sweatband and sneakers",
  "A chill sloth wearing a backwards cap and a gym towel around its neck",
  "A small energetic robot coach with a whistle and a glowing heart screen",
];

export function AvatarCreator({ avatar, images, onDone }: {
  avatar: Avatar | null; images: Images; onDone: () => Promise<void>;
}) {
  const initialStage: Stage = !avatar ? "describe"
    : avatar.status === "ready" ? "done"
    : avatar.status === "moods_pending" ? "moods"
    : avatar.status === "portraits_ready" ? "choose" : "describe";

  const [stage, setStage] = useState<Stage>(initialStage);
  const [name, setName] = useState(avatar?.name ?? "");
  const [description, setDescription] = useState(avatar?.description ?? "");
  const [personality, setPersonality] = useState(avatar?.personality ?? "");
  const [candidates, setCandidates] = useState(avatar?.candidates ?? []);
  const [picked, setPicked] = useState<string | null>(null);
  const [imgs, setImgs] = useState<Images>(images);
  const [error, setError] = useState<string | null>(avatar?.error ?? null);
  const [finishing, setFinishing] = useState(false);

  // Poll while mood faces are generating in the background
  useEffect(() => {
    if (stage !== "moods") return;
    const t = setInterval(async () => {
      const res = await fetch("/api/avatar/status");
      if (!res.ok) return;
      const s = await res.json();
      setImgs({ portrait: s.portrait, moods: s.moods });
      if (s.status === "ready" || s.status === "error") {
        setError(s.error);
        setStage("done");
      }
    }, 4000);
    return () => clearInterval(t);
  }, [stage]);

  async function generate() {
    setStage("generating"); setError(null); setPicked(null);
    const res = await fetch("/api/avatar/portraits", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description, personality: personality || undefined }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error); setStage("describe"); return; }
    setCandidates(data.candidates); setStage("choose");
  }

  async function choose() {
    if (!picked) return;
    setStage("moods");
    const res = await fetch("/api/avatar/choose", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assetId: picked }),
    });
    if (!res.ok) { toast.error((await res.json()).error); setStage("choose"); }
  }

  if (stage === "describe") return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Avo" maxLength={40} />
      </div>
      <div className="space-y-1.5">
        <Label>What do they look like?</Label>
        <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={600}
          placeholder="Species/character, colours, outfit, accessories…" />
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => setDescription(ex)}
              className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted">{ex.split(" with")[0]}</button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Personality (optional)</Label>
        <Input value={personality} onChange={(e) => setPersonality(e.target.value)} placeholder="e.g. tough-love drill sergeant with a soft side" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="w-full h-10" disabled={!name || description.length < 10} onClick={generate}>Generate portraits</Button>
      <Button variant="ghost" className="w-full" onClick={() => onDone()}>Skip for now</Button>
    </div>
  );

  if (stage === "generating") return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <Loader2 className="size-8 animate-spin text-violet-400" />
      <p className="font-medium">Drawing {name || "your guide"}…</p>
      <p className="text-sm text-muted-foreground">Generating 4 options. This usually takes 20–60 seconds.</p>
    </div>
  );

  if (stage === "choose") return (
    <div className="space-y-4">
      <p className="text-sm">Pick your favourite {name}:</p>
      <div className="grid grid-cols-2 gap-3">
        {candidates.map((c) => (
          <button key={c.assetId} onClick={() => setPicked(c.assetId)}
            className={cn("overflow-hidden rounded-xl border-4 transition", picked === c.assetId ? "border-violet-500" : "border-transparent")}>
            <img src={c.url} alt="Portrait option" className="aspect-square w-full object-cover" />
          </button>
        ))}
      </div>
      <Button className="w-full h-10" disabled={!picked} onClick={choose}>Use this one</Button>
      <Button variant="outline" className="w-full" onClick={() => setStage("describe")}><RefreshCw /> Change description</Button>
    </div>
  );

  // moods / done
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-2">
        <AvatarFace src={imgs.portrait} name={name} size={140} />
        <p className="text-lg font-semibold">{name}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {MOODS.map((m) => (
          <div key={m} className="flex flex-col items-center gap-1">
            {imgs.moods[m]
              ? <AvatarFace src={imgs.moods[m]} mood={m} size={80} />
              : <div className="flex size-20 items-center justify-center rounded-full bg-muted">
                  {stage === "moods" ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : "—"}
                </div>}
            <span className="text-xs capitalize text-muted-foreground">{m}</span>
          </div>
        ))}
      </div>
      {stage === "moods" && <p className="text-center text-sm text-muted-foreground">Creating mood faces… about 1–2 minutes. You can continue — they&apos;ll appear when ready.</p>}
      {error && <p className="text-center text-sm text-amber-400">{error}</p>}
      <div className="grid gap-2">
        <Button className="w-full h-10" disabled={finishing} onClick={async () => { setFinishing(true); await onDone(); }}>
          {finishing ? <Loader2 className="animate-spin" /> : null} Continue
        </Button>
        <Button variant="outline" onClick={() => setStage("describe")}><RefreshCw /> Start over</Button>
      </div>
    </div>
  );
}
