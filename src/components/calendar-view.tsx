"use client";
import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { addDays, addMonths, fmt, monthGrid, weekStart } from "@/lib/dates";
import type { DayWeather, Entry } from "@/lib/types";
import { useAct, useData } from "./data";
import { AutoFlatlay, Flatlay, Thumb } from "./garment";
import { PlanDialog, repeatNote } from "./plan-dialog";
import { Button, Empty, Hanger, IconButton, LinkButton, PageHead } from "./ui";
import { WeatherChip } from "./weather";

type View = "day" | "week" | "month" | "history";
export function EntryArt({ e, className }: { e: Entry; className?: string }) {
  const { looks } = useData();
  const look = looks.find((l) => l.id === e.outfitId);
  // A day already worn shows what was worn, even if the outfit has changed since.
  const same = look && look.pieces.length === e.itemIds.length && look.pieces.every((p) => e.itemIds.includes(p.itemId));
  return same ? <Flatlay pieces={look.pieces} background={look.background} className={className} label={e.outfitName} /> : <AutoFlatlay itemIds={e.itemIds} className={className} label={e.outfitName} />;
}
export function CalendarView({ weather }: { weather: Record<string, DayWeather> }) {
  const { today, looks, profile, byId, entries } = useData();
  const { act, api, busy } = useAct();
  const params = useSearchParams();
  const [view, setView] = useState<View>((params.get("view") as View) ?? "month"), [at, setAt] = useState(params.get("day") ?? today);
  const [plan, setPlan] = useState<{ day?: string; entry?: Entry } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const by = useMemo(() => entries.reduce((m, e) => m.set(e.day, [...(m.get(e.day) ?? []), e]), new Map<string, Entry[]>()), [entries]);
  const wx = (d: string) => weather[d] ?? by.get(d)?.find((e) => e.weather)?.weather ?? null;
  const step = (n: number) => setAt(view === "month" ? addMonths(at, n) : addDays(at, view === "week" ? n * 7 : n));
  const days = view === "month" ? monthGrid(at) : Array.from({ length: 7 }, (_, i) => addDays(weekStart(at), i));
  const title = view === "month" ? fmt(at, { month: "long", year: "numeric" }) : view === "week" ? `${fmt(days[0], { day: "numeric", month: "short" })} to ${fmt(days[6], { day: "numeric", month: "short" })}` : fmt(at, { weekday: "long", day: "numeric", month: "long" });
  const setStatus = (e: Entry, status: Entry["status"]) => act(e.id, () => api(`calendar/${e.id}`, { method: "PATCH", json: { status } }), status === "worn" ? "Logged as worn" : status === "skipped" ? "Marked as not worn" : "Back to planned");
  const remove = (e: Entry) => act(e.id, () => api(`calendar/${e.id}`, { method: "DELETE" }), "Removed from calendar", e.outfitId ? () => api("calendar", { json: { day: e.day, outfitId: e.outfitId, occasion: e.occasion, notes: e.notes, worn: e.status === "worn" } }) : undefined);
  const drop = (day: string, id: string) => { setOver(null); const e = entries.find((x) => x.id === id); if (e && e.day !== day && e.status === "planned") void act(id, () => api(`calendar/${id}`, { method: "PATCH", json: { day } }), `Moved to ${fmt(day, { weekday: "long", day: "numeric", month: "short" })}`); };
  const dnd = (day: string) => ({ onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(day); }, onDragLeave: () => setOver(null), onDrop: (e: React.DragEvent) => { e.preventDefault(); drop(day, e.dataTransfer.getData("text/plain")); } });
  const est = days.some((d) => wx(d)?.source === "estimate");
  const worn = entries.filter((e) => e.status === "worn");
  const openDay = (d: string) => { setAt(d); setView("day"); };

  return (
    <>
      <PageHead title={view === "history" ? "Outfit history" : title}>
        <div role="tablist" aria-label="View" className="flex rounded-md border border-line bg-paper p-0.5">{(["day", "week", "month", "history"] as const).map((v) => <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={clsx("h-9 rounded-sm px-3 text-[13px] capitalize", view === v ? "bg-ink text-paper" : "text-soft hover:text-ink")}>{v}</button>)}</div>
        {view !== "history" && <div className="flex items-center"><IconButton label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-5" /></IconButton><Button size="sm" look="quiet" onClick={() => setAt(today)}>Today</Button><IconButton label="Next" onClick={() => step(1)}><ChevronRight className="size-5" /></IconButton></div>}
        <Button onClick={() => setPlan({ day: view === "day" ? at : today })} disabled={!looks.length}><Plus className="size-4" aria-hidden />Plan outfit</Button>
      </PageHead>
      {!looks.length && !entries.length ? <Empty art={<Hanger />} title="Nothing planned yet" action={<LinkButton href="/studio/new">Build an outfit</LinkButton>}>Save an outfit in the studio and you can give it a day here. Once you mark it worn, your wear counts and history take care of themselves.</Empty> : view === "month" ? (
        <div>
          <div className="grid grid-cols-7 border-b border-ink/70 pb-2 text-[12px] text-soft">{days.slice(0, 7).map((d) => <span key={d} className="px-1.5"><span className="sm:hidden">{fmt(d, { weekday: "narrow" })}</span><span className="max-sm:hidden">{fmt(d, { weekday: "short" })}</span></span>)}</div>
          <div className="grid grid-cols-7">{days.map((d) => { const list = by.get(d) ?? [], w = weather[d], out = d.slice(0, 7) !== at.slice(0, 7), e = list[0]; return (
            <div key={d} {...dnd(d)} className={clsx("group relative flex min-h-24 flex-col border-b border-line p-1 sm:min-h-36 sm:border-r sm:p-1.5 sm:nth-[7n]:border-r-0", out && "opacity-45", over === d && "bg-chalk-soft")}>
              <button type="button" onClick={() => openDay(d)} aria-label={`${fmt(d, { day: "numeric", month: "long" })}${list.length ? `, ${list.map((x) => x.outfitName).join(", ")}` : ""}`} className="absolute inset-0" />
              <div className="pointer-events-none flex items-center justify-between text-[13px] tabular-nums"><span className={clsx("grid size-6 place-items-center rounded-full", d === today && "bg-chalk font-semibold text-white")}>{Number(d.slice(8))}</span>{w && d >= today && <span className="text-[12px] max-lg:hidden"><WeatherChip w={w} small /></span>}</div>
              {e && <div draggable={e.status === "planned"} onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e.id)} onClick={() => openDay(d)} className={clsx("relative mt-1 cursor-pointer", e.status === "skipped" && "opacity-35")}><EntryArt e={e} className="mx-auto w-full max-w-24" />{e.status === "worn" && <span title="Worn" className="absolute right-0.5 bottom-0.5 grid size-4 place-items-center rounded-full bg-good text-white sm:right-2 sm:size-5"><Check className="size-3" aria-label="Worn" /></span>}</div>}
              {list.length > 1 && <span className="pointer-events-none mt-1 text-center text-[12px] text-soft">+{list.length - 1}</span>}
              {!e && d >= today && looks.length > 0 && <button type="button" aria-label={`Plan ${fmt(d, { day: "numeric", month: "long" })}`} onClick={() => setPlan({ day: d })} className="relative m-auto hidden size-9 place-items-center rounded-full text-soft opacity-0 transition group-hover:opacity-100 hover:bg-ink hover:text-paper focus-visible:opacity-100 md:grid"><Plus className="size-4" /></button>}
            </div>); })}</div>
        </div>
      ) : view === "week" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7 lg:gap-2.5">{days.map((d) => { const list = by.get(d) ?? [], w = wx(d); return (
          <section key={d} {...dnd(d)} className={clsx("flex flex-col rounded-md p-3 lg:p-2.5", over === d ? "bg-chalk-soft" : d === today ? "bg-paper" : "bg-tile")}>
            <header className="mb-2.5 flex items-baseline justify-between gap-2 lg:flex-col lg:gap-0.5"><button type="button" onClick={() => openDay(d)} className="text-left font-medium hover:underline">{fmt(d, { weekday: "short", day: "numeric" })}{d === today && <span className="stitch ml-2 pb-0.5 text-[13px] text-chalk">Today</span>}</button>{w && <span className="text-[13px]"><WeatherChip w={w} small /></span>}</header>
            {list.map((e) => <button key={e.id} type="button" draggable={e.status === "planned"} onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e.id)} onClick={() => openDay(d)} className={clsx("mb-2 grid grid-cols-[5.5rem_1fr] gap-3 text-left lg:block", e.status === "skipped" && "opacity-40")}><EntryArt e={e} /><span className="min-w-0"><span className="mt-1.5 block truncate text-[14px] font-medium">{e.outfitName}</span><span className="block truncate text-[13px] text-faint">{e.status === "worn" ? "Worn" : e.status === "skipped" ? "Not worn" : e.occasion}</span></span></button>)}
            {!list.length && <button type="button" disabled={!looks.length} onClick={() => setPlan({ day: d })} className="stitch-box grid min-h-20 flex-1 place-items-center rounded-md text-[13px] text-soft hover:bg-chalk-soft hover:text-ink lg:min-h-44">{d < today ? "Log what you wore" : "Plan"}</button>}
          </section>); })}</div>
      ) : view === "day" ? (
        <div>{wx(at) && <p className="-mt-4 mb-6 flex items-center gap-2"><WeatherChip w={wx(at)!} />{wx(at)!.source === "estimate" && <span className="text-[13px] text-faint">seasonal estimate</span>}</p>}
          {(by.get(at) ?? []).map((e) => { const note = e.status === "planned" && repeatNote(entries, e.itemIds, e.day, profile.repeatDays, e.id); return (
            <article key={e.id} className="mb-8 grid gap-6 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] md:gap-10"><EntryArt e={e} />
              <div><h2 className="display text-[2rem]">{e.outfitName}</h2><p className="mt-1 text-soft">{e.occasion}{e.status !== "planned" && `, ${e.status === "worn" ? "worn" : "not worn"}`}</p>{e.notes && <p className="mt-3">{e.notes}</p>}{note && <p className="mt-4 rounded-md bg-warn-soft px-4 py-3 text-[14px] text-warn">{note}</p>}
                <ul className="mt-5 grid gap-2">{e.itemIds.map((i) => byId.get(i)).filter((g) => !!g).map((g) => <li key={g.id}><Link href={`/closet?item=${g.id}`} className="flex items-center gap-3 hover:underline"><Thumb item={g} className="size-12" /><span className="text-[14px]">{g.name}</span></Link></li>)}</ul>
                <div className="mt-6 flex flex-wrap gap-2">{e.status !== "worn" && e.day <= today && <Button busy={busy === e.id} onClick={() => setStatus(e, "worn")}><Check className="size-4" aria-hidden />{e.day === today ? "Wearing it" : "I wore this"}</Button>}{e.status === "planned" && e.day < today && <Button look="line" onClick={() => setStatus(e, "skipped")}><X className="size-4" aria-hidden />Did not wear it</Button>}{e.status !== "planned" && <Button look="line" onClick={() => setStatus(e, "planned")}>Undo</Button>}{e.status === "planned" && <Button look="line" onClick={() => setPlan({ entry: e })}>Change</Button>}<IconButton label="Remove from calendar" className="size-11!" onClick={() => remove(e)}><Trash2 className="size-[18px]" /></IconButton></div></div></article>); })}
          {!(by.get(at) ?? []).length && <Empty title={at < today ? "Nothing logged" : "Nothing planned"} action={<><Button disabled={!looks.length} onClick={() => setPlan({ day: at })}>{at < today ? "Log an outfit" : "Choose an outfit"}</Button><LinkButton look="line" href="/stylist">Ask the stylist</LinkButton></>}>{at < today ? "Add what you wore to keep your wear counts honest." : "Pick a saved outfit, or let the stylist suggest one for the weather."}</Empty>}
        </div>
      ) : worn.length ? <History worn={worn} /> : <Empty title="No history yet">Outfits you mark as worn collect here.</Empty>}
      {est && view !== "history" && view !== "day" && <p className="mt-4 text-[13px] text-faint">Temperatures marked ~ are seasonal estimates{profile.latitude == null ? <>. <Link href="/style" className="underline underline-offset-2">Set your location</Link> for a forecast.</> : "."}</p>}
      <PlanDialog open={!!plan} onClose={() => setPlan(null)} day={plan?.day} entry={plan?.entry} />
    </>
  );
}
function History({ worn }: { worn: Entry[] }) {
  const months = worn.reduce((m, e) => m.set(e.day.slice(0, 7), [...(m.get(e.day.slice(0, 7)) ?? []), e]), new Map<string, Entry[]>());
  const times = worn.reduce((m, e) => m.set(e.outfitName, (m.get(e.outfitName) ?? 0) + 1), new Map<string, number>());
  return <div className="grid gap-10">{[...months].map(([m, list]) => <section key={m}><h2 className="mb-3 font-semibold">{fmt(m + "-01", { month: "long", year: "numeric" })} <span className="font-normal text-faint">{list.length} outfits</span></h2><div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">{list.map((e) => <div key={e.id}><EntryArt e={e} /><p className="mt-1.5 truncate text-[13px]">{e.outfitName}</p><p className="text-[12px] text-faint">{fmt(e.day, { weekday: "short", day: "numeric" })}{times.get(e.outfitName)! > 1 && `, worn ${times.get(e.outfitName)}×`}</p></div>)}</div></section>)}</div>;
}
