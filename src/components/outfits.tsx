"use client";
import { CalendarPlus, Copy, Ellipsis, FolderPlus, Heart, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Look } from "@/lib/types";
import { useAct, useData } from "./data";
import { Flatlay } from "./garment";
import { PlanDialog } from "./plan-dialog";
import { Button, Chip, Dialog, Empty, Hanger, LinkButton, PageHead, useUi } from "./ui";

export function Outfits() {
  const { looks, collections, items } = useData();
  const { act, api, busy } = useAct();
  const { confirm } = useUi();
  const [q, setQ] = useState(""), [col, setCol] = useState("all"), [tag, setTag] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null), [filing, setFiling] = useState<Look | null>(null), [name, setName] = useState("");
  const tags = useMemo(() => [...new Set(looks.flatMap((l) => l.tags))].sort(), [looks]);
  const shown = looks.filter((l) => (col === "all" || (col === "fav" ? l.favourite : l.collectionIds.includes(col))) && (!tag || l.tags.includes(tag)) && `${l.name} ${l.notes} ${l.occasions.join(" ")} ${l.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const newCollection = async () => { if (!name.trim()) return; const c = await act("col", () => api<{ id: string }>("collections", { json: { name } })); setName(""); return c?.id; };
  if (!looks.length) return <><PageHead title="Outfit studio" /><Empty art={<Hanger />} title="No outfits yet" action={items.length ? <LinkButton href="/studio/new"><Plus className="size-4" aria-hidden />Open a blank canvas</LinkButton> : <LinkButton href="/closet/add">Add clothes first</LinkButton>}>{items.length ? "Lay pieces side by side on the canvas until something clicks, then save it. Saved outfits can go on your calendar." : "The canvas works with what is in your closet, so start there."}</Empty></>;
  const current = collections.find((c) => c.id === col);
  return (
    <>
      <PageHead title="Outfit studio" sub={`${looks.length} saved outfit${looks.length === 1 ? "" : "s"}`}><LinkButton href="/studio/new"><Plus className="size-4" aria-hidden />New outfit</LinkButton></PageHead>
      <div className="mb-7 grid gap-3">
        <label className="relative max-w-md"><span className="sr-only">Search outfits</span><Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" className="field pl-10" placeholder="Search by name, occasion or tag" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="no-bar -mx-5 flex items-center gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0"><Chip on={col === "all"} onClick={() => setCol("all")}>All</Chip><Chip on={col === "fav"} onClick={() => setCol("fav")}>Favourites</Chip>{collections.map((c) => <Chip key={c.id} on={col === c.id} onClick={() => setCol(c.id)}>{c.name}</Chip>)}
          {current && <button type="button" className="px-2 text-[13px] whitespace-nowrap text-soft underline underline-offset-4 hover:text-bad" onClick={async () => { if (await confirm({ title: `Delete “${current.name}”?`, body: "The outfits in it stay in your studio.", yes: "Delete collection", danger: true })) { setCol("all"); void act("dc", () => api(`collections/${current.id}`, { method: "DELETE" }), "Collection deleted"); } }}>Delete collection</button>}</div>
        {tags.length > 0 && <div className="no-bar -mx-5 flex gap-4 overflow-x-auto px-5 text-[13px] md:mx-0 md:flex-wrap md:px-0">{tags.map((t) => <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)} className={tag === t ? "stitch pb-1 font-medium" : "pb-1 text-faint hover:text-ink"}>#{t}</button>)}</div>}
      </div>
      {shown.length ? <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">{shown.map((l) => (
        <article key={l.id} className="group relative">
          <Link href={`/studio/${l.id}`} className="block"><Flatlay pieces={l.pieces} background={l.background} className="transition-shadow duration-300 group-hover:shadow-lift" /></Link>
          <div className="mt-2.5 flex flex-wrap items-start gap-x-1"><div className="min-w-0 flex-1 max-sm:basis-full"><h2 className="truncate font-medium"><Link href={`/studio/${l.id}`}>{l.name}</Link></h2><p className="truncate text-[13px] text-faint">{l.wornCount ? `Worn ${l.wornCount} time${l.wornCount > 1 ? "s" : ""}` : l.occasions[0] ?? "Not worn yet"}</p></div>
            <button type="button" aria-pressed={l.favourite} aria-label={l.favourite ? `Remove ${l.name} from favourites` : `Add ${l.name} to favourites`} className={`-mt-1.5 grid size-9 max-sm:-ml-2 shrink-0 place-items-center ${l.favourite ? "text-chalk" : "text-soft hover:text-ink"}`} onClick={() => act(`f${l.id}`, () => api(`outfits/${l.id}`, { method: "PATCH", json: { favourite: !l.favourite } }))}><Heart className="size-[18px]" strokeWidth={1.7} fill={l.favourite ? "currentColor" : "none"} /></button>
            <Menu label={`More for ${l.name}`} items={[
              { Icon: CalendarPlus, text: "Plan for a day", run: () => setPlan(l.id) }, { Icon: Pencil, text: "Edit on canvas", href: `/studio/${l.id}` }, { Icon: Copy, text: "Duplicate", run: () => void act("dup", () => api(`outfits/${l.id}/duplicate`, { method: "POST" }), "Duplicated") }, { Icon: FolderPlus, text: "Collections", run: () => setFiling(l) },
              { Icon: Trash2, text: "Delete", bad: true, run: async () => { if (await confirm({ title: `Delete “${l.name}”?`, body: "Plans for it are removed. Days you already wore it stay in your history.", yes: "Delete outfit", danger: true })) void act("del", () => api(`outfits/${l.id}`, { method: "DELETE" }), "Outfit deleted"); } },
            ]} /></div>
        </article>))}</div> : <Empty title="Nothing here" action={<Button look="line" onClick={() => { setQ(""); setCol("all"); setTag(null); }}>Show all outfits</Button>}>{col !== "all" && col !== "fav" ? "Add outfits to this collection from the menu under each one." : "No outfit matches that."}</Empty>}
      <PlanDialog open={!!plan} onClose={() => setPlan(null)} outfitId={plan ?? undefined} />
      <Dialog open={!!filing} onClose={() => setFiling(null)} title="Collections" footer={<Button onClick={() => setFiling(null)}>Done</Button>}>
        {filing && <CollectionPicker selected={looks.find((l) => l.id === filing.id)?.collectionIds ?? []} onChange={(ids) => act("file", () => api(`outfits/${filing.id}`, { method: "PATCH", json: { collectionIds: ids } }))} />}
        <form className="mt-5 flex gap-2" onSubmit={async (e) => { e.preventDefault(); const id = await newCollection(); const l = looks.find((x) => x.id === filing?.id); if (id && l) void act("file", () => api(`outfits/${l.id}`, { method: "PATCH", json: { collectionIds: [...l.collectionIds, id] } })); }}><input aria-label="New collection" className="field" placeholder="New collection" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /><Button type="submit" look="line" busy={busy === "col"}>Add</Button></form>
      </Dialog>
    </>
  );
}
export function CollectionPicker({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  const { collections } = useData();
  if (!collections.length) return <p className="text-[14px] text-soft">No collections yet. Name one below.</p>;
  return <div className="flex flex-wrap gap-2">{collections.map((c) => <Chip key={c.id} on={selected.includes(c.id)} onClick={() => onChange(selected.includes(c.id) ? selected.filter((x) => x !== c.id) : [...selected, c.id])}>{c.name}</Chip>)}</div>;
}
type Entry = { Icon: typeof Copy; text: string; bad?: boolean; run?: () => void; href?: string };
export function Menu({ label, items }: { label: string; items: Entry[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!(e instanceof KeyboardEvent) ? !box.current?.contains(e.target as Node) : e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", away);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", away); };
  }, [open]);
  const cls = "flex h-11 w-full items-center gap-3 px-4 text-left text-[14px] hover:bg-ink/5";
  return <div ref={box} className="relative -mt-1.5 shrink-0"><button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 place-items-center text-soft hover:text-ink"><Ellipsis className="size-5" /></button>
    {open && <div role="menu" className="absolute right-0 bottom-10 z-20 w-52 animate-[pop_.16s_var(--ease-out)] rounded-md bg-paper py-1.5 shadow-lift">{items.map(({ Icon, text, bad, run, href }) => href ? <Link key={text} role="menuitem" href={href} className={cls}><Icon className="size-4 text-soft" aria-hidden />{text}</Link> : <button key={text} type="button" role="menuitem" onClick={() => { setOpen(false); run?.(); }} className={`${cls} ${bad ? "text-bad" : ""}`}><Icon className={`size-4 ${bad ? "" : "text-soft"}`} aria-hidden />{text}</button>)}</div>}</div>;
}
