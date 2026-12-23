"use client";
import clsx from "clsx";
import { BookmarkPlus, CalendarPlus, Check, Grid2x2, Repeat2, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { autoLayout } from "@/lib/layout";
import { signature } from "@/lib/styling/taste";
import { useAct, useData } from "./data";
import { AutoFlatlay, Thumb } from "./garment";
import { PlanDialog } from "./plan-dialog";
import { Button, Chip, IconButton, useUi } from "./ui";

export type Idea = { title: string; itemIds: string[]; why: string[]; occasion: string };
const WHY_NOT = [["colours", "The colours"], ["shapes", "The pieces"], ["occasion", "Wrong occasion"], ["repeat", "Too familiar"]] as const;

/** One suggestion: save it, plan it, change a piece, open it on the canvas, or say what you think. */
export function LookCard({ idea, verdict: initial = 0, compact }: { idea: Idea; verdict?: number; compact?: boolean }) {
  const { byId, looks } = useData();
  const { act, busy, api } = useAct();
  const { toast } = useUi();
  const [ids, setIds] = useState(idea.itemIds), [verdict, setVerdict] = useState(initial), [asking, setAsking] = useState(false);
  const [swap, setSwap] = useState<{ id: string; options: string[] | null } | null>(null), [plan, setPlan] = useState<string | null>(null), [saved, setSaved] = useState<string | null>(null);
  const items = ids.map((i) => byId.get(i)).filter((g) => !!g);
  const known = saved ?? looks.find((l) => signature(l.pieces.map((p) => p.itemId)) === signature(ids))?.id ?? null;
  if (!items.length) return null;
  const save = async () => known ?? (await act("save", () => api<{ id: string }>("outfits", { json: { name: idea.title, notes: idea.why.join(" ").slice(0, 2000), occasions: idea.occasion ? [idea.occasion.slice(0, 30)] : [], source: "stylist", pieces: autoLayout(items) } }), (r) => { setSaved(r.id); toast("Saved to your studio"); }))?.id;
  const rate = (v: number, reason = "") => { setVerdict(v); void act("rate", () => api("stylist/feedback", { json: { itemIds: ids, verdict: v, reason } }), v === 1 ? "Noted. More like this." : reason ? "Noted. I will steer away from that." : undefined); };
  const pick = async (id: string) => {
    if (swap?.id === id) { setSwap(null); return; }
    setSwap({ id, options: null });
    const r = await act("swap", () => api<{ options: string[] }>("stylist/swap", { json: { itemIds: ids, replaceId: id } }));
    setSwap(r ? { id, options: r.options } : null);
  };
  return (
    <article className={clsx("rounded-md bg-paper", compact ? "" : "sm:grid sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]")} data-testid="look-card">
      <div className="flex items-center rounded-md bg-tile"><AutoFlatlay itemIds={ids} className="w-full" label={`${idea.title}: ${items.map((g) => g.name).join(", ")}`} /></div>
      <div className="flex min-w-0 flex-col p-4 sm:p-5">
        <h3 className="display text-[1.5rem] leading-[1.1]">{idea.title}</h3>
        <ul className="mt-2.5 grid gap-1.5 text-[14px] text-soft">{idea.why.map((w) => <li key={w}>{w}</li>)}</ul>
        <div className="mt-4"><p className="mb-1.5 flex items-center gap-1.5 text-[13px] text-faint"><Repeat2 className="size-3.5" aria-hidden />Tap a piece to change it</p><div className="flex flex-wrap gap-1.5">{items.map((g) => <button key={g.id} type="button" title={g.name} aria-label={`Change ${g.name}`} aria-expanded={swap?.id === g.id} onClick={() => pick(g.id)} className={clsx("rounded-md border-[1.5px]", swap?.id === g.id ? "border-chalk" : "border-transparent hover:border-ink/25")}><Thumb item={g} className="size-13" /></button>)}</div></div>
        {swap && <div className="mt-3 rounded-md bg-wall p-3"><p className="text-[13px]">Instead of the {byId.get(swap.id)?.name.toLowerCase()}</p>{swap.options === null ? <div className="skeleton mt-2 h-14 rounded-md" role="status" aria-label="Looking for alternatives" /> : swap.options.length ? <div className="no-bar mt-2 flex gap-1.5 overflow-x-auto">{swap.options.map((o) => { const g = byId.get(o); return g && <button key={o} type="button" title={g.name} aria-label={`Use ${g.name}`} onClick={() => { setIds((l) => l.map((x) => (x === swap.id ? o : x))); setSwap(null); setSaved(null); setVerdict(0); }}><Thumb item={g} className="size-14 hover:ring-1 hover:ring-chalk" /></button>; })}</div> : <p className="mt-1 text-[13px] text-soft">You own nothing else that fits this spot.</p>}</div>}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
          <Button size="sm" busy={busy === "save"} disabled={!!known} onClick={save}>{known ? <Check className="size-4" aria-hidden /> : <BookmarkPlus className="size-4" aria-hidden />}{known ? "Saved" : "Save"}</Button>
          <Button size="sm" look="line" onClick={async () => { const id = await save(); if (id) setPlan(id); }}><CalendarPlus className="size-4" aria-hidden />Plan</Button>
          <Link href={known ? `/studio/${known}` : `/studio/new?items=${ids.join(",")}&title=${encodeURIComponent(idea.title)}&occasion=${encodeURIComponent(idea.occasion)}`} aria-label="Open on the canvas" title="Open on the canvas" className="grid size-9 place-items-center rounded-md text-soft hover:bg-ink/6 hover:text-ink"><Grid2x2 className="size-[18px]" /></Link>
          <span className="flex-1" />
          <IconButton label="More like this" active={verdict === 1} className="size-9!" onClick={() => { setAsking(false); rate(verdict === 1 ? 0 : 1); }}><ThumbsUp className="size-[18px]" fill={verdict === 1 ? "currentColor" : "none"} /></IconButton>
          <IconButton label="Not for me" active={verdict === -1} className="size-9!" onClick={() => { if (verdict === -1) { setAsking(false); rate(0); } else { rate(-1); setAsking(true); } }}><ThumbsDown className="size-[18px]" fill={verdict === -1 ? "currentColor" : "none"} /></IconButton>
        </div>
        {asking && <div className="mt-3 rounded-md bg-wall p-3"><p className="mb-2 text-[13px]">What was off?</p><div className="flex flex-wrap gap-1.5">{WHY_NOT.map(([k, l]) => <Chip key={k} className="h-8! px-3!" onClick={() => { rate(-1, k); setAsking(false); }}>{l}</Chip>)}</div></div>}
      </div>
      <PlanDialog open={!!plan} onClose={() => setPlan(null)} outfitId={plan ?? undefined} />
    </article>
  );
}
