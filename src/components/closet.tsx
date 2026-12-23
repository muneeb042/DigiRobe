"use client";
import clsx from "clsx";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { COLOR_NAMES, COLORS } from "@/lib/color";
import { ago } from "@/lib/dates";
import { CATEGORIES, FORMALITY, MATERIALS, SEASONS } from "@/lib/domain";
import { money } from "@/lib/money";
import type { Garment } from "@/lib/types";
import { useAct, useData } from "./data";
import { GarmentTile } from "./garment";
import { ItemSheet } from "./item-sheet";
import { Button, Chip, Dialog, Empty, Hanger, LinkButton, PageHead, Swatch } from "./ui";

type Filters = { colors: string[]; seasons: string[]; formality: number[]; materials: string[]; brands: string[]; status: string[] };
const none: Filters = { colors: [], seasons: [], formality: [], materials: [], brands: [], status: [] };
const SORTS: Record<string, { label: string; by: (a: Garment, b: Garment) => number; note?: (g: Garment, today: string, currency: string) => string }> = {
  new: { label: "Newest first", by: (a, b) => (a.createdAt < b.createdAt ? 1 : -1) }, name: { label: "Name", by: (a, b) => a.name.localeCompare(b.name) },
  color: { label: "Colour", by: (a, b) => COLOR_NAMES.indexOf(a.colorName as never) - COLOR_NAMES.indexOf(b.colorName as never) || a.name.localeCompare(b.name) },
  most: { label: "Most worn", by: (a, b) => b.wears - a.wears, note: (g) => `${g.wears} wear${g.wears === 1 ? "" : "s"}` }, least: { label: "Least worn", by: (a, b) => a.wears - b.wears, note: (g) => `${g.wears} wear${g.wears === 1 ? "" : "s"}` },
  rested: { label: "Longest unworn", by: (a, b) => (a.lastWorn ?? "").localeCompare(b.lastWorn ?? ""), note: (g, t) => (g.lastWorn ? `Worn ${ago(g.lastWorn, t)}` : g.wears ? "Not worn since you added it" : "Never worn") },
  price: { label: "Price, high to low", by: (a, b) => (b.price ?? -1) - (a.price ?? -1), note: (g, _t, c) => money(g.price, c) || "No price" },
};

export function Closet() {
  const { items, today, profile } = useData();
  const { act, api } = useAct();
  const router = useRouter(), params = useSearchParams();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(params.get("category") ?? "All");
  const [sort, setSort] = useState("new");
  const [f, setF] = useState<Filters>({ ...none, colors: params.getAll("color") });
  const [sheet, setSheet] = useState(false);
  const query = useDeferredValue(q);
  const openId = params.get("item");
  const open = (id: string | null) => router.replace(id ? `/closet?item=${id}` : "/closet", { scroll: false });
  const active = items.filter((i) => i.status !== "archived" || f.status.includes("archived"));
  const counts = useMemo(() => new Map(CATEGORIES.map((c) => [c, active.filter((i) => i.category === c).length])), [active]);
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return active.filter((i) => {
      if (cat === "Favourites" ? !i.favourite : cat !== "All" && i.category !== cat) return false;
      if (f.colors.length && !f.colors.includes(i.colorName)) return false;
      if (f.seasons.length && !f.seasons.some((s) => i.seasons.includes(s))) return false;
      if (f.formality.length && !f.formality.includes(i.formality)) return false;
      if (f.materials.length && !f.materials.includes(i.material)) return false;
      if (f.brands.length && !f.brands.includes(i.brand)) return false;
      if (f.status.length && !f.status.includes(i.status)) return false;
      const hay = `${i.name} ${i.brand} ${i.subtype} ${i.category} ${i.colorName} ${i.material} ${i.pattern} ${i.size} ${i.notes} ${i.seasons.join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    }).sort(SORTS[sort].by);
  }, [active, cat, f, query, sort]);
  const on = Object.values(f).reduce((n, l) => n + l.length, 0);
  const flip = <K extends keyof Filters>(k: K, v: Filters[K][number]) => setF((x) => ({ ...x, [k]: (x[k] as unknown[]).includes(v) ? (x[k] as unknown[]).filter((y) => y !== v) : [...x[k], v] }) as Filters);
  const of = (k: "colorName" | "brand" | "material") => [...new Set(items.map((i) => i[k]).filter(Boolean))].sort();
  const fav = (g: Garment) => act(`fav${g.id}`, () => api(`items/${g.id}`, { method: "PATCH", json: { favourite: !g.favourite } }));

  if (!items.length) return <><PageHead title="My closet" /><Empty art={<Hanger />} title="An empty rail, for now" action={<LinkButton href="/closet/add"><Plus className="size-4" aria-hidden />Add your first pieces</LinkButton>}>Lay a few favourites on a plain surface, take a photo of each, and add them together. Ten pieces are enough for the stylist to start working.</Empty></>;
  return (
    <>
      <PageHead title="My closet" sub={`${active.length} piece${active.length === 1 ? "" : "s"}`}><LinkButton href="/closet/add"><Plus className="size-4" aria-hidden />Add pieces</LinkButton></PageHead>
      <div className="sticky top-0 z-20 -mx-5 mb-6 bg-wall/95 px-5 py-3 backdrop-blur-sm md:-mx-9 md:px-9 lg:-mx-12 lg:px-12">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Search your closet</span><Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" className="field pl-10" placeholder="Search by name, brand or colour" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <label className="max-sm:hidden"><span className="sr-only">Sort by</span><select className="field w-48" value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
          <Button look="line" onClick={() => setSheet(true)} className="bg-paper"><SlidersHorizontal className="size-4" aria-hidden /><span className="max-xs:sr-only">Filter</span>{on > 0 && <span className="grid size-5 place-items-center rounded-full bg-chalk text-[12px] text-white">{on}</span>}</Button>
        </div>
        <div className="no-bar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="group" aria-label="Category">
          {["All", "Favourites", ...CATEGORIES.filter((c) => counts.get(c))].map((c) => <Chip key={c} on={cat === c} onClick={() => setCat(c)}>{c}{counts.has(c as never) && <span className={clsx("tabular-nums", cat === c ? "text-paper/70" : "text-faint")}>{counts.get(c as never)}</span>}</Chip>)}
        </div>
      </div>
      {shown.length ? (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:gap-x-5 md:gap-y-9 xl:grid-cols-4 2xl:grid-cols-5">{shown.map((g, i) => <GarmentTile key={g.id} item={g} eager={i < 8} onOpen={() => open(g.id)} onFav={() => fav(g)} note={SORTS[sort].note?.(g, today, profile.currency)} />)}</div>
      ) : <Empty title="No pieces match" action={<Button look="line" onClick={() => { setF(none); setQ(""); setCat("All"); }}>Clear search and filters</Button>}>Try fewer filters, or another word.</Empty>}

      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filter and sort" side footer={<><Button look="quiet" onClick={() => setF(none)} disabled={!on}>Clear all</Button><Button onClick={() => setSheet(false)}>Show {shown.length} piece{shown.length === 1 ? "" : "s"}</Button></>}>
        <div className="grid gap-7">
          <section className="sm:hidden"><h3 className="mb-2.5 text-[13px] font-medium">Sort</h3><select aria-label="Sort by" className="field" value={sort} onChange={(e) => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></section>
          <Group title="Colour">{of("colorName").map((c) => <Chip key={c} on={f.colors.includes(c)} onClick={() => flip("colors", c)}><Swatch hex={COLORS[c as never]} />{c}</Chip>)}</Group>
          <Group title="Season">{SEASONS.map((s) => <Chip key={s} on={f.seasons.includes(s)} onClick={() => flip("seasons", s)}>{s}</Chip>)}</Group>
          <Group title="How dressy">{FORMALITY.slice(1).map((s, i) => <Chip key={s} on={f.formality.includes(i + 1)} onClick={() => flip("formality", i + 1)}>{s}</Chip>)}</Group>
          <Group title="Material">{MATERIALS.filter((m) => items.some((i) => i.material === m)).map((m) => <Chip key={m} on={f.materials.includes(m)} onClick={() => flip("materials", m)}>{m}</Chip>)}</Group>
          {of("brand").length > 0 && <Group title="Brand">{of("brand").map((b) => <Chip key={b} on={f.brands.includes(b)} onClick={() => flip("brands", b)}>{b}</Chip>)}</Group>}
          <Group title="Where it is">{[["available", "Ready to wear"], ["laundry", "In the wash"], ["archived", "Archived"]].map(([k, l]) => <Chip key={k} on={f.status.includes(k)} onClick={() => flip("status", k)}>{l}</Chip>)}</Group>
        </div>
      </Dialog>
      <ItemSheet id={openId} onClose={() => open(null)} />
    </>
  );
}
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => <section><h3 className="mb-2.5 text-[13px] font-medium">{title}</h3><div className="flex flex-wrap gap-2">{children}</div></section>;
