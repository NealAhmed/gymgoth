"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Check, Loader2, Plus, Send, X } from "lucide-react";
import { confirmMeal } from "@/app/actions/log";
import { AvatarFace } from "@/components/avatar-face";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { shrinkImage } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { MealEstimate, MealItem } from "@/lib/ai/schemas";

type Msg = { role: "user" | "assistant"; text: string; image?: string };
type Compare = { provider: string; model: string; estimate: MealEstimate; totals: { kcal: number } } | null;

const sum = (items: MealItem[], k: keyof MealItem) => items.reduce((a, i) => a + (Number(i[k]) || 0), 0);

export function MealLogger({ date, returnTo, coachName, coachFace }: {
  date: string; returnTo: string; coachName: string; coachFace: string | null;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", text: "What are you eating? Describe it or snap a photo and I'll estimate the calories." },
  ]);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mealId, setMealId] = useState<string | null>(null);
  const [draft, setDraft] = useState<MealEstimate | null>(null);
  const [edited, setEdited] = useState(false);
  const [compare, setCompare] = useState<Compare>(null);
  const [meta, setMeta] = useState<{ model: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    try {
      const small = await shrinkImage(f);
      setPhoto(small); setPreview(URL.createObjectURL(small));
    } catch { toast.error("Couldn't read that image."); }
  }

  async function send() {
    if (!text.trim() && !photo) return;
    const userMsg: Msg = { role: "user", text: text.trim() || "📷", image: preview ?? undefined };
    setMessages((m) => [...m, userMsg]);
    const fd = new FormData();
    fd.set("date", date); fd.set("message", text.trim());
    if (mealId) fd.set("mealId", mealId);
    if (draft) fd.set("draft", JSON.stringify(draft));
    if (photo) fd.set("image", photo);
    setText(""); setPhoto(null); setPreview(null); setBusy(true);
    try {
      const res = await fetch("/api/meal/estimate", { method: "POST", body: fd });
      const data = await res.json();
      if (data.mealId) setMealId(data.mealId);
      if (!res.ok) throw new Error(data.error);
      setDraft(data.estimate); setEdited(false); setCompare(data.compare); setMeta({ model: data.model });
      setMessages((m) => [...m, { role: "assistant", text: data.estimate.reply }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong";
      // Keep the failure visible in the chat and give the text back so it's one tap to resend
      setMessages((m) => [...m, { role: "assistant", text: `⚠️ ${msg}` }]);
      if (userMsg.text !== "📷") setText(userMsg.text);
      toast.error(msg);
    } finally { setBusy(false); }
  }

  function updateItem(i: number, patch: Partial<MealItem>) {
    if (!draft) return;
    setDraft({ ...draft, items: draft.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
    setEdited(true);
  }

  async function confirm() {
    if (!draft || !mealId) return;
    setSaving(true);
    const r = await confirmMeal(mealId, { title: draft.title, mealType: draft.mealType, items: draft.items, userEdited: edited });
    setSaving(false);
    if (!r.ok) return toast.error(r.error);
    toast.success(`Logged ${Math.round(sum(draft.items, "kcal"))} kcal`);
    router.push(returnTo);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* chat */}
      <div className="space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-2", m.role === "user" && "justify-end")}>
            {m.role === "assistant" && <AvatarFace src={coachFace} name={coachName} size={32} className="ring-2" />}
            <div className={cn("max-w-[80%] space-y-2 rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
              m.role === "user" ? "bg-violet-600 text-white" : "bg-background border")}>
              {m.image && <img src={m.image} alt="Meal" className="max-h-48 rounded-lg" />}
              {m.text}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {coachName} is estimating…</div>}
      </div>

      {/* composer */}
      <div className="sticky bottom-20 space-y-2 rounded-2xl border bg-background p-2 shadow-sm">
        {preview && (
          <div className="relative inline-block">
            <img src={preview} alt="Selected" className="h-20 rounded-lg" />
            <button className="absolute -top-2 -right-2 rounded-full bg-foreground p-0.5 text-background" onClick={() => { setPhoto(null); setPreview(null); }}><X className="size-3" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          <Button variant="outline" size="icon-lg" onClick={() => fileRef.current?.click()} aria-label="Add photo"><Camera /></Button>
          <Textarea rows={1} className="min-h-9 flex-1 resize-none" placeholder={draft ? "Correct me or answer my questions…" : "e.g. 2 eggs scrambled in butter, 2 slices sourdough"}
            value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <Button size="icon-lg" disabled={busy || (!text.trim() && !photo)} onClick={send} aria-label="Send"><Send /></Button>
        </div>
      </div>

      {/* draft */}
      {draft && (
        <Card>
          <CardHeader className="space-y-2">
            <Input value={draft.title} onChange={(e) => { setDraft({ ...draft, title: e.target.value }); }} className="font-semibold" />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <select value={draft.mealType} onChange={(e) => setDraft({ ...draft, mealType: e.target.value as MealEstimate["mealType"] })}
                className="h-7 rounded-md border bg-transparent px-2 capitalize">
                {["breakfast", "lunch", "dinner", "snack"].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <span>Confidence: {draft.confidence}</span>
              {meta && <span className="ml-auto">{meta.model}</span>}
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-[1fr_3.5rem_3.5rem_1.5rem] gap-1 text-xs text-muted-foreground">
              <span>Item</span><span>kcal</span><span>Prot g</span><span />
            </div>
            {draft.items.map((it, i) => (
              <div key={i} className="grid grid-cols-[1fr_3.5rem_3.5rem_1.5rem] items-center gap-1">
                <div className="min-w-0">
                  <Input value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} className="h-7 text-sm" />
                  <p className="truncate px-1 text-[11px] text-muted-foreground">{it.quantity} {it.unit} · C {Math.round(it.carbs_g)} · F {Math.round(it.fat_g)}</p>
                </div>
                <Input type="number" value={Math.round(it.kcal)} onChange={(e) => updateItem(i, { kcal: Number(e.target.value) })} className="h-7 px-1 text-sm" />
                <Input type="number" value={Math.round(it.protein_g)} onChange={(e) => updateItem(i, { protein_g: Number(e.target.value) })} className="h-7 px-1 text-sm" />
                <button aria-label="Remove item" onClick={() => { setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) }); setEdited(true); }}
                  className="text-muted-foreground hover:text-destructive"><X className="size-4" /></button>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={() => { setDraft({ ...draft, items: [...draft.items, { name: "", quantity: 1, unit: "serving", kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }] }); setEdited(true); }}>
              <Plus /> Add item
            </Button>
            <div className="flex justify-between border-t pt-2 text-sm font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{Math.round(sum(draft.items, "kcal"))} kcal · P {Math.round(sum(draft.items, "protein_g"))} · C {Math.round(sum(draft.items, "carbs_g"))} · F {Math.round(sum(draft.items, "fat_g"))}</span>
            </div>
            {compare && (
              <div className="rounded-lg bg-muted/60 p-2 text-xs">
                <span className="font-medium capitalize">{compare.provider}</span> ({compare.model}) estimates <b>{compare.totals.kcal} kcal</b>.{" "}
                <button className="underline" onClick={() => { setDraft({ ...compare.estimate, title: draft.title }); setEdited(false); }}>Use theirs</button>
              </div>
            )}
            <Button className="w-full h-10" disabled={saving || !draft.items.length} onClick={confirm}>
              {saving ? <Loader2 className="animate-spin" /> : <Check />} Looks right — log it
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
