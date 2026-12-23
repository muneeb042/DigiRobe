"use client";
import { LocateFixed, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { api, messageOf } from "@/lib/api";
import { COLOR_NAMES, COLORS } from "@/lib/color";
import { AESTHETICS } from "@/lib/domain";
import { Button, Field } from "./ui";

export const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
export function AestheticPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">{AESTHETICS.map((a) => { const on = value.includes(a.name); return <button key={a.name} type="button" aria-pressed={on} onClick={() => onChange(flip(value, a.name))} className={`rounded-md border p-3.5 text-left transition-colors ${on ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink/50"}`}><span className="display block text-[1.2rem]">{a.name}</span><span className={`mt-1 block text-[13px] leading-snug ${on ? "text-paper/75" : "text-faint"}`}>{a.line}</span></button>; })}</div>;
}
/** One palette for both lists: a first tap loves a colour, a second avoids it, a third clears it. */
export function ColorPicker({ loved, avoided, onChange }: { loved: string[]; avoided: string[]; onChange: (loved: string[], avoided: string[]) => void }) {
  return <div className="flex flex-wrap gap-x-2 gap-y-3">{COLOR_NAMES.map((c) => { const l = loved.includes(c), a = avoided.includes(c); return <button key={c} type="button" aria-label={`${c}: ${l ? "loved" : a ? "avoided" : "neutral"}`} onClick={() => (l ? onChange(loved.filter((x) => x !== c), [...avoided, c]) : a ? onChange(loved, avoided.filter((x) => x !== c)) : onChange([...loved, c], avoided))} className="group w-15 text-center"><span className={`relative mx-auto block size-11 rounded-full border-2 p-0.5 ${l ? "border-chalk" : "border-transparent group-hover:border-ink/20"}`}><span className={`block size-full rounded-full ring-1 ring-ink/15 ring-inset ${a ? "opacity-40" : ""}`} style={{ background: COLORS[c] }} />{a && <span aria-hidden className="absolute top-1/2 left-0 h-0.5 w-full -rotate-45 bg-bad" />}</span><span className={`mt-1 block text-[12px] ${l ? "font-medium" : a ? "text-bad line-through" : "text-faint"}`}>{c}</span></button>; })}</div>;
}
export type Place = { place: string | null; latitude: number | null; longitude: number | null };
export function PlacePicker({ value, onChange }: { value: Place; onChange: (p: Place) => void }) {
  const [q, setQ] = useState(value.place ?? ""), [found, setFound] = useState<{ label: string; latitude: number; longitude: number }[]>([]), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2 || q === value.place) { setFound([]); return; }
    const stop = new AbortController();
    const id = setTimeout(async () => { try { const r = await api<typeof found>(`places?q=${encodeURIComponent(q)}`, { signal: stop.signal }); setFound(r); setNote(r.length ? "" : "No match. You can keep this name and get seasonal estimates."); } catch (e) { if (!stop.signal.aborted) setNote(messageOf(e)); } }, 350);
    return () => { stop.abort(); clearTimeout(id); };
  }, [q, value.place]);
  const here = () => {
    setBusy(true);
    navigator.geolocation?.getCurrentPosition((p) => { const v = { place: "Current location", latitude: Math.round(p.coords.latitude * 100) / 100, longitude: Math.round(p.coords.longitude * 100) / 100 }; onChange(v); setQ(v.place); setBusy(false); setNote(""); }, () => { setBusy(false); setNote("Your browser did not share a location. Type your city instead."); }, { timeout: 9000 });
  };
  return <div className="max-w-md"><Field label="City" hint={note || "Used only for the weather."}>{(p) => <div className="flex gap-2"><input {...p} className="field" value={q} placeholder="Srinagar" autoComplete="off" onChange={(e) => setQ(e.target.value)} onBlur={() => { if (q !== value.place) setTimeout(() => setQ((now) => { if (now !== value.place && !found.length) onChange({ place: now.trim() || null, latitude: null, longitude: null }); return now; }), 200); }} /><Button look="line" busy={busy} onClick={here} aria-label="Use my current location" className="px-3!"><LocateFixed className="size-4.5" aria-hidden /></Button></div>}</Field>
    {found.length > 0 && <ul className="mt-1 overflow-hidden rounded-md border border-line bg-paper">{found.map((f) => <li key={`${f.latitude}${f.longitude}`}><button type="button" onClick={() => { onChange({ place: f.label, latitude: f.latitude, longitude: f.longitude }); setQ(f.label); setFound([]); }} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14px] hover:bg-chalk-soft"><MapPin className="size-4 text-faint" aria-hidden />{f.label}</button></li>)}</ul>}</div>;
}
