"use client";
import { ArrowRight, Check, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addDays, ago, fmt } from "@/lib/dates";
import { money } from "@/lib/money";
import { wardrobeStats } from "@/lib/stats";
import type { DayWeather, Entry } from "@/lib/types";
import { EntryArt } from "./calendar-view";
import { useAct, useData } from "./data";
import { GarmentTile, Thumb } from "./garment";
import { LookCard, type Idea } from "./look-card";
import { PlanDialog } from "./plan-dialog";
import { Button, Empty, Hanger, LinkButton, SectionTitle } from "./ui";
import { WeatherChip, describe } from "./weather";
import { useRouter } from "next/navigation";

export function Dashboard({ weather, ideas }: { weather: Record<string, DayWeather>; ideas: Idea[] }) {
  const { user, items, looks, entries, today, profile } = useData();
  const { act, api, busy } = useAct();
  const router = useRouter();
  const [plan, setPlan] = useState<string | null>(null), [pick, setPick] = useState(0);
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => setHour(new Date().getHours()), []);
  const s = useMemo(() => wardrobeStats(items, today), [items, today]);
  const todays = entries.filter((e) => e.day === today && e.status !== "skipped"), open = entries.filter((e) => e.status === "planned" && e.day < today && e.day >= addDays(today, -7)).slice(0, 3);
  const w = weather[today], week = Object.keys(weather);
  const setStatus = (e: Entry, status: string) => act(e.id, () => api(`calendar/${e.id}`, { method: "PATCH", json: { status } }), status === "worn" ? "Logged as worn" : "Marked as not worn");
  const hello = hour == null ? "Hello" : hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const steps = [{ done: items.length >= 10, text: `Add ten pieces (${Math.min(items.length, 10)} of 10)`, href: "/closet/add" }, { done: looks.length > 0, text: "Save an outfit", href: items.length ? "/studio/new" : "/closet/add" }, { done: entries.length > 0, text: "Plan a day", href: "/calendar" }, { done: profile.latitude != null || !!profile.place, text: "Set your location for weather", href: "/style" }];
  const todo = steps.filter((x) => !x.done);
  const idea = ideas[pick % Math.max(1, ideas.length)];
  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 md:mb-10"><div><p className="text-soft">{fmt(today, { weekday: "long", day: "numeric", month: "long" })}</p><h1 className="display mt-1 text-[2.5rem] md:text-[3.6rem]">{hello}, {user.name.split(" ")[0]}</h1></div>
        <div className="text-[15px]"><p className="flex items-center gap-2 text-[17px]"><WeatherChip w={w} /><span>{describe(w.code).text}</span></p><Link href="/style" className="mt-0.5 flex items-center gap-1.5 text-[13px] text-faint hover:text-ink"><MapPin className="size-3.5" aria-hidden />{profile.place?.split(",")[0] ?? "Set your location"}{w.source === "estimate" && ", seasonal estimate"}</Link></div></header>

      {open.length > 0 && <section className="mb-8 grid gap-2">{open.map((e) => <div key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md bg-paper p-3"><EntryArt e={e} className="w-12" /><p className="min-w-40 flex-1">Did you wear <b className="font-medium">{e.outfitName}</b> on {fmt(e.day, { weekday: "long" })}?</p><div className="flex gap-2"><Button size="sm" busy={busy === e.id} onClick={() => setStatus(e, "worn")}><Check className="size-4" aria-hidden />Yes</Button><Button size="sm" look="line" onClick={() => setStatus(e, "skipped")}>No</Button></div></div>)}</section>}

      {!items.length ? <Empty art={<Hanger />} title="Let’s fill the rail" action={<LinkButton href="/closet/add"><Plus className="size-4" aria-hidden />Add your first pieces</LinkButton>}>Start with what you wear most. With a top, a bottom and shoes in here, this page begins suggesting what to put on.</Empty> : (
        <section className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div><SectionTitle>{todays.length ? "Today’s outfit" : "Today’s idea"}</SectionTitle>
            {todays.length ? todays.slice(0, 1).map((e) => <article key={e.id} className="rounded-md bg-paper sm:grid sm:grid-cols-[minmax(0,17rem)_1fr]"><EntryArt e={e} /><div className="flex flex-col p-5"><h3 className="display text-[1.8rem]">{e.outfitName}</h3><p className="mt-1 text-soft">{e.occasion}</p>{e.notes && <p className="mt-3 text-[14px]">{e.notes}</p>}<div className="mt-auto flex flex-wrap gap-2 pt-6">{e.status === "worn" ? <p className="flex items-center gap-2 text-good"><Check className="size-4" aria-hidden />Worn today</p> : <Button size="sm" busy={busy === e.id} onClick={() => setStatus(e, "worn")}><Check className="size-4" aria-hidden />Wearing it</Button>}<LinkButton size="sm" look="line" href={`/calendar?view=day&day=${today}`}>Open</LinkButton></div></div></article>)
              : idea ? <><LookCard key={idea.itemIds.join()} idea={idea} />{ideas.length > 1 && <button type="button" onClick={() => setPick(pick + 1)} className="mt-3 text-[14px] text-soft underline underline-offset-4 hover:text-ink">Show me another</button>}<p className="mt-1.5 text-[13px] text-faint">Chosen by DigiRobe’s styling rules for today’s weather.</p></>
              : <Empty title="Almost enough for an outfit" action={<LinkButton look="line" href="/closet/add">Add more pieces</LinkButton>}>A full look needs a top, a bottom and shoes that are ready to wear.</Empty>}
          </div>
          <div className="grid content-start gap-9">
            {todo.length > 0 && <div><SectionTitle>Getting started</SectionTitle><ul className="grid gap-px">{steps.map((x) => <li key={x.text}><Link href={x.href} className={`flex items-center gap-3 border-b border-line py-2.5 ${x.done ? "text-faint line-through" : "hover:border-ink"}`}><span className={`grid size-5 place-items-center rounded-full border ${x.done ? "border-chalk bg-chalk text-white" : "border-ink/40"}`}>{x.done && <Check className="size-3" aria-label="Done" />}</span><span className="flex-1">{x.text}</span>{!x.done && <ArrowRight className="size-4 text-faint" aria-hidden />}</Link></li>)}</ul></div>}
            <div><SectionTitle href="/analytics" link="Analytics">In numbers</SectionTitle><dl className="grid grid-cols-3 gap-3">{[["Pieces", String(s.total)], ["Outfits", String(looks.length)], ["Per wear", s.average ? money(s.average, profile.currency) : "–"]].map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt className="text-[13px] text-faint">{k}</dt><dd className="display text-[2rem] tabular-nums">{v}</dd></div>)}</dl></div>
            <div><SectionTitle>Worth another outing</SectionTitle><ul>{s.resting.slice(0, 4).map((g) => <li key={g.id}><Link href={`/stylist?q=${encodeURIComponent(`Style my ${g.name.toLowerCase()} three ways`)}`} className="flex items-center gap-3.5 border-b border-line py-2 hover:bg-tile"><Thumb item={g} className="size-12" /><span className="min-w-0 flex-1"><span className="block truncate">{g.name}</span><span className="block text-[13px] text-faint">{g.lastWorn ? `Worn ${ago(g.lastWorn, today)}` : g.wears ? "Not since you added it" : "Never worn"}</span></span><span className="text-[13px] text-soft">Style it</span></Link></li>)}</ul></div>
          </div>
        </section>)}

      {items.length > 0 && <section className="mt-14"><SectionTitle href="/calendar?view=week" link="Calendar">The week ahead</SectionTitle><div className="no-bar -mx-5 flex gap-3 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-7 md:px-0">{week.map((d) => { const e = entries.find((x) => x.day === d && x.status !== "skipped"); return <div key={d} className="w-32 shrink-0 md:w-auto"><p className="mb-1.5 flex items-baseline justify-between text-[13px] md:flex-col md:gap-1 xl:flex-row"><span className={d === today ? "stitch pb-0.5 font-medium" : ""}>{d === today ? "Today" : fmt(d, { weekday: "short", day: "numeric" })}</span><WeatherChip w={weather[d]} small /></p>{e ? <Link href={`/calendar?view=day&day=${d}`}><EntryArt e={e} /><span className="mt-1.5 block truncate text-[13px]">{e.outfitName}</span></Link> : <button type="button" disabled={!looks.length} aria-label={`Plan ${fmt(d, { weekday: "long" })}`} onClick={() => setPlan(d)} className="stitch-box grid aspect-4/5 w-full place-items-center rounded-md text-soft hover:bg-chalk-soft hover:text-ink disabled:opacity-60"><Plus className="size-5" strokeWidth={1.5} aria-hidden /></button>}</div>; })}</div></section>}
      {items.length > 0 && <section className="mt-14"><SectionTitle href="/closet" link="My closet">Newest in your closet</SectionTitle><div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-6">{items.slice(0, 6).map((g) => <GarmentTile key={g.id} item={g} onOpen={() => router.push(`/closet?item=${g.id}`)} />)}</div></section>}
      <PlanDialog open={!!plan} onClose={() => setPlan(null)} day={plan ?? undefined} />
    </>
  );
}
