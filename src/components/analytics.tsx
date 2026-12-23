"use client";
import clsx from "clsx";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ago, fmt } from "@/lib/dates";
import { money } from "@/lib/money";
import { wardrobeStats, weeklyWears } from "@/lib/stats";
import type { Garment } from "@/lib/types";
import { useData } from "./data";
import { Flatlay, Thumb } from "./garment";
import { Empty, Hanger, LinkButton, PageHead, SectionTitle, Swatch } from "./ui";

export function Analytics({ days }: { days: string[] }) {
  const { items, looks, today, profile } = useData();
  const s = useMemo(() => wardrobeStats(items, today), [items, today]);
  const weeks = useMemo(() => weeklyWears(days, today), [days, today]);
  const [table, setTable] = useState(false);
  const cash = (n: number | null, compact = false) => (n == null ? "–" : money(n, profile.currency, compact));
  if (!items.length) return <><PageHead title="Analytics" /><Empty art={<Hanger />} title="Numbers need clothes" action={<LinkButton href="/closet/add">Add pieces</LinkButton>}>Once your closet has a few pieces and some wears, this page shows what earns its place.</Empty></>;
  const top = Math.max(...s.categories.map((c) => c.n)), high = Math.max(1, ...weeks.map((w) => w.n));
  const favs = [...looks].filter((l) => l.wornCount || l.favourite).sort((a, b) => b.wornCount - a.wornCount).slice(0, 4);
  return (
    <>
      <PageHead title="Analytics" sub="What you own, what you reach for, and what it costs each time." />
      <dl className="grid grid-cols-2 gap-y-7 border-y border-ink/70 py-7 lg:grid-cols-4">
        {[["Pieces", String(s.total), `${s.recent} worn in the last 90 days`], ["Paid in total", cash(s.paid, true), s.unpriced ? `${s.unpriced} without a price` : "Every piece has a price"], ["Estimated value now", cash(s.value, true), "35% off in year one, then 15% a year"], ["Average cost per wear", cash(s.average), "Across priced pieces"]].map(([k, v, n]) => <div key={k} className="flex flex-col px-1 lg:border-l lg:border-line lg:px-6 lg:first:border-0 lg:first:pl-0"><dt className="text-[13px] text-soft">{k}</dt><dd className="display my-1.5 text-[2.1rem] tabular-nums sm:text-[2.6rem]">{v}</dd><dd className="text-[13px] text-faint">{n}</dd></div>)}
      </dl>

      <div className="mt-12 grid gap-x-14 gap-y-12 *:min-w-0 max-lg:grid-cols-1 lg:grid-cols-2">
        <section><SectionTitle>By category</SectionTitle>
          <ul className="grid gap-1">{s.categories.map((c) => <li key={c.name}><Link href={`/closet?category=${encodeURIComponent(c.name)}`} className="group grid grid-cols-[6.5rem_1fr_2rem] items-center gap-3 py-1.5 text-[14px]"><span className="group-hover:underline">{c.name}</span><span className="h-3.5"><span className="block h-full rounded-r-[4px] bg-chalk transition-opacity group-hover:opacity-80" style={{ width: `${(c.n / top) * 100}%` }} /></span><span className="text-right tabular-nums">{c.n}</span></Link></li>)}</ul></section>
        <section><SectionTitle>By colour</SectionTitle>
          <div className="flex h-24 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={s.colors.map((c) => `${c.name} ${c.n}`).join(", ")}>{s.colors.map((c) => <span key={c.name} title={`${c.name}: ${c.n}`} className="min-w-0.5 ring-1 ring-ink/10 ring-inset transition-[flex-grow] duration-300 hover:opacity-85" style={{ flexGrow: c.n, background: c.hex }} />)}</div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">{s.colors.map((c) => <li key={c.name}><Link href={`/closet?color=${encodeURIComponent(c.name)}`} className="flex items-center gap-2 hover:underline"><Swatch hex={c.hex} />{c.name} <span className="text-faint tabular-nums">{c.n}</span></Link></li>)}</ul></section>

        <section className="lg:col-span-2"><div className="mb-4 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Pieces worn each week</h2><button type="button" className="text-[13px] text-soft underline-offset-4 hover:underline" onClick={() => setTable(!table)}>{table ? "Show chart" : "Show table"}</button></div>
          {table ? <table className="w-full max-w-md text-[14px]"><thead><tr className="border-b border-ink/70 text-left"><th className="py-2 font-medium">Week of</th><th className="py-2 text-right font-medium">Pieces worn</th></tr></thead><tbody>{weeks.map((w) => <tr key={w.from} className="border-b border-line"><td className="py-1.5">{fmt(w.from, { day: "numeric", month: "short" })}</td><td className="text-right tabular-nums">{w.n}</td></tr>)}</tbody></table>
            : <div className="flex h-52 items-end gap-1 border-b border-ink/50 sm:gap-2.5">{weeks.map((w, i) => <div key={w.from} tabIndex={0} aria-label={`Week of ${fmt(w.from, { day: "numeric", month: "long" })}: ${w.n} pieces worn`} className="group relative flex h-full flex-1 items-end justify-center outline-none"><span className={clsx("w-full max-w-9 rounded-t-[4px] transition-colors", i === weeks.length - 1 ? "bg-chalk" : "bg-chalk/75 group-hover:bg-chalk group-focus:bg-chalk")} style={{ height: `${(w.n / high) * 88}%` }} /><span className="pointer-events-none absolute z-10 hidden rounded-sm bg-ink px-2.5 py-1.5 text-[12px] whitespace-nowrap text-paper group-hover:block group-focus:block" style={{ bottom: `calc(${(w.n / high) * 88}% + .4rem)` }}><b className="font-semibold">{w.n}</b> pieces, {fmt(w.from, { day: "numeric", month: "short" })} to {fmt(w.to, { day: "numeric", month: "short" })}</span></div>)}</div>}
          {!table && <div aria-hidden className="mt-2 flex gap-1 text-center text-[12px] text-faint sm:gap-2.5">{weeks.map((w, i) => <span key={w.from} className={clsx("flex min-w-0 flex-1 justify-center whitespace-nowrap", i % 2 && "max-sm:invisible")}>{i === weeks.length - 1 ? "Now" : fmt(w.from, { day: "numeric", month: "short" })}</span>)}</div>}</section>

        <Ranking title="Most worn" rows={s.most.map((g) => [g, `${g.wears} wears`])} />
        <Ranking title="Waiting longest" empty="Everything has had a recent outing." rows={s.resting.slice(0, 6).map((g) => [g, g.lastWorn ? ago(g.lastWorn, today) : g.wears ? "Not since you added it" : "Never worn"])} />
        <Ranking title="Best value per wear" empty="Add prices to see this." rows={s.perWear.slice(0, 6).map((p) => [p.item, `${cash(p.cost)} a wear`])} />
        <Ranking title="Most expensive per wear" empty="Add prices to see this." rows={s.perWear.slice(-6).reverse().map((p) => [p.item, `${cash(p.cost)} a wear`])} />
        <section className="lg:col-span-2"><SectionTitle href="/studio" link="All outfits">Outfits you return to</SectionTitle>{favs.length ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">{favs.map((l) => <Link key={l.id} href={`/studio/${l.id}`}><Flatlay pieces={l.pieces} background={l.background} /><span className="mt-2 block truncate font-medium">{l.name}</span><span className="text-[13px] text-faint">{l.wornCount ? `Worn ${l.wornCount} times` : "Favourite, not worn yet"}</span></Link>)}</div> : <p className="text-soft">Mark outfits as worn on your calendar and they appear here.</p>}</section>
      </div>
    </>
  );
}
const Ranking = ({ title, rows, empty = "Nothing to show yet." }: { title: string; rows: [Garment, string][]; empty?: string }) => <section><SectionTitle>{title}</SectionTitle>{rows.length ? <ul>{rows.map(([g, n]) => <li key={g.id} className="border-b border-line"><Link href={`/closet?item=${g.id}`} className="flex items-center gap-3.5 py-2 hover:bg-tile"><Thumb item={g} className="size-12" /><span className="min-w-0 flex-1 truncate">{g.name}</span><span className="text-[14px] text-soft tabular-nums">{n}</span></Link></li>)}</ul> : <p className="text-soft">{empty}</p>}</section>;
