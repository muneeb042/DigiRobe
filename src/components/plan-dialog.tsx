"use client";
import clsx from "clsx";
import { Check, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { addDays, daysBetween, fmt } from "@/lib/dates";
import { OCCASIONS } from "@/lib/domain";
import type { Entry } from "@/lib/types";
import { useAct, useData } from "./data";
import { Flatlay } from "./garment";
import { Button, Chip, Dialog, Field } from "./ui";

/** Notes when an outfit, or most of it, is already on nearby days. */
export function repeatNote(entries: Entry[], itemIds: string[], day: string, repeatDays: number, skip?: string) {
  if (!repeatDays) return null;
  let best: { e: Entry; gap: number; same: boolean } | null = null;
  for (const e of entries) {
    if (e.id === skip || e.status === "skipped") continue;
    const gap = Math.abs(daysBetween(e.day, day));
    if (gap > repeatDays) continue;
    const shared = e.itemIds.filter((i) => itemIds.includes(i)).length;
    const same = shared === itemIds.length && shared === e.itemIds.length;
    if ((same || shared / Math.max(1, itemIds.length) >= 0.7) && (!best || gap < best.gap)) best = { e, gap, same };
  }
  if (!best) return null;
  const when = fmt(best.e.day, { weekday: "short", day: "numeric", month: "short" });
  return `${best.same ? "The same outfit" : "Mostly the same pieces"} ${best.e.status === "worn" ? "worn" : "planned"} on ${when}${best.gap ? `, ${best.gap} day${best.gap > 1 ? "s" : ""} apart` : ""}.`;
}

export function PlanDialog({ open, onClose, day: startDay, outfitId: startOutfit, entry }: { open: boolean; onClose: () => void; day?: string; outfitId?: string; entry?: Entry | null }) {
  const { looks, today, profile, entries } = useData();
  const { act, busy, api } = useAct();
  const [day, setDay] = useState(today), [outfitId, setOutfit] = useState<string | null>(null), [occasion, setOccasion] = useState("Everyday"), [notes, setNotes] = useState(""), [q, setQ] = useState("");
  useEffect(() => {
    if (!open) return;
    const id = entry?.outfitId ?? startOutfit ?? null;
    setDay(entry?.day ?? startDay ?? today); setOutfit(id); setNotes(entry?.notes ?? ""); setQ("");
    setOccasion(entry?.occasion ?? looks.find((l) => l.id === id)?.occasions[0] ?? "Everyday");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = looks.find((l) => l.id === outfitId);
  const note = useMemo(() => look && repeatNote(entries, look.pieces.map((p) => p.itemId), day, profile.repeatDays, entry?.id), [look, entries, day, profile.repeatDays, entry]);
  const list = [...looks].filter((l) => `${l.name} ${l.tags.join(" ")} ${l.occasions.join(" ")}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(b.id === outfitId) - Number(a.id === outfitId) || Number(b.favourite) - Number(a.favourite));
  const past = day <= today;
  const save = async (worn: boolean) => {
    const r = await act("plan", () => entry ? api(`calendar/${entry.id}`, { method: "PATCH", json: { day, ...(outfitId ? { outfitId } : {}), occasion, notes, ...(worn ? { status: "worn" } : {}) } }) : api("calendar", { json: { day, outfitId, occasion, notes, worn } }), worn ? "Logged as worn" : entry ? "Plan updated" : `Planned for ${fmt(day, { weekday: "long", day: "numeric", month: "long" })}`);
    if (r) onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={entry ? "Change plan" : "Plan an outfit"} wide footer={<>{past && entry?.status !== "worn" && <Button look="line" disabled={!outfitId} busy={busy === "plan"} onClick={() => save(true)}><Check className="size-4" aria-hidden />{day === today ? "Wearing it now" : "I wore this"}</Button>}{(!past || day === today || entry) && <Button disabled={!outfitId && !entry} busy={busy === "plan"} onClick={() => save(false)}>{entry ? "Save" : "Add to calendar"}</Button>}</>}>
      <div className="mb-4 flex flex-wrap gap-2">{[0, 1, 2].map((n) => <Chip key={n} on={day === addDays(today, n)} onClick={() => setDay(addDays(today, n))}>{n === 0 ? "Today" : n === 1 ? "Tomorrow" : fmt(addDays(today, 2), { weekday: "long" })}</Chip>)}</div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Day">{(p) => <input {...p} type="date" required className="field" value={day} min={addDays(today, -700)} max={addDays(today, 700)} onChange={(e) => e.target.value && setDay(e.target.value)} />}</Field>
        <Field label="Occasion">{(p) => <><input {...p} list="occasions" className="field" value={occasion} maxLength={40} onChange={(e) => setOccasion(e.target.value)} /><datalist id="occasions">{OCCASIONS.map((o) => <option key={o} value={o} />)}</datalist></>}</Field>
      </div>
      {note && <p className="mt-4 flex gap-2.5 rounded-md bg-warn-soft px-4 py-3 text-[14px] text-warn"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{note}</p>}
      <div className="mt-5 flex items-end justify-between gap-4"><h3 className="text-[13px] font-medium">Outfit</h3>{looks.length > 6 && <input type="search" aria-label="Search outfits" placeholder="Search outfits" className="field h-9 min-h-0 max-w-52 py-1 text-[14px]" value={q} onChange={(e) => setQ(e.target.value)} />}</div>
      {looks.length ? <div role="radiogroup" aria-label="Outfit" className="mt-2.5 grid max-h-[22rem] grid-cols-3 gap-3 overflow-y-auto p-0.5 sm:grid-cols-4">{list.map((l) => <button key={l.id} type="button" role="radio" aria-checked={l.id === outfitId} onClick={() => { setOutfit(l.id); if (!entry && l.occasions[0]) setOccasion(l.occasions[0]); }} className="text-left"><Flatlay pieces={l.pieces} background={l.background} className={clsx("outline-2 outline-offset-1", l.id === outfitId ? "outline-chalk" : "outline-transparent")} /><span className="mt-1.5 block truncate text-[13px]">{l.name}</span></button>)}</div> : <p className="mt-2 text-soft">Save an outfit in the studio first, then plan it here.</p>}
      <Field label="Notes" optional className="mt-5">{(p) => <input {...p} className="field" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
    </Dialog>
  );
}
