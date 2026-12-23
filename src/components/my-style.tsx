"use client";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { messageOf } from "@/lib/api";
import { COLORS, type ColorFamily } from "@/lib/color";
import { loadPhoto, toBlob } from "@/lib/cutout";
import { FITS, FORMALITY, OCCASIONS } from "@/lib/domain";
import type { Board } from "@/server/style";
import { useAct, useData } from "./data";
import { Flatlay, Pic } from "./garment";
import { send } from "./photo";
import { AestheticPicker, ColorPicker, flip, PlacePicker } from "./prefs";
import { Button, Chip, Dialog, Empty, Field, IconButton, PageHead, SectionTitle, Swatch, useUi } from "./ui";

type Learned = { likes: number; dislikes: number; colors: string[]; notColors: string[]; types: string[]; notTypes: string[]; formality: number };
export function MyStyle({ boards, learned }: { boards: Board[]; learned: Learned }) {
  const { profile, looks } = useData();
  const { act, api, busy } = useAct();
  const { confirm, toast } = useUi();
  const [p, setP] = useState({ aesthetics: profile.aesthetics, lovedColors: profile.lovedColors, avoidedColors: profile.avoidedColors, fits: profile.fits, occasions: profile.occasions, about: profile.about, repeatDays: profile.repeatDays, place: profile.place, latitude: profile.latitude, longitude: profile.longitude });
  const [dirty, setDirty] = useState(false);
  const set = (x: Partial<typeof p>) => { setP((o) => ({ ...o, ...x })); setDirty(true); };
  const save = () => act("save", () => api("profile", { method: "PATCH", json: p }), () => { setDirty(false); toast("Saved. The stylist uses this from now on."); });
  const favs = looks.filter((l) => l.favourite);
  return (
    <>
      <PageHead title="My style" sub="What you tell the stylist here, and what it picks up from how you react and dress." />
      <div className="grid grid-cols-1 gap-13">
        <section><SectionTitle>Aesthetics</SectionTitle><AestheticPicker value={p.aesthetics} onChange={(aesthetics) => set({ aesthetics })} /></section>
        <section><SectionTitle>Colours</SectionTitle><p className="-mt-2 mb-4 text-[14px] text-soft">Tap once for a colour you love, twice for one you avoid.</p><ColorPicker loved={p.lovedColors} avoided={p.avoidedColors} onChange={(lovedColors, avoidedColors) => set({ lovedColors, avoidedColors })} /></section>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <section><SectionTitle>Fits you like</SectionTitle><div className="flex flex-wrap gap-2">{FITS.map((f) => <Chip key={f} on={p.fits.includes(f)} onClick={() => set({ fits: flip(p.fits, f) })}>{f}</Chip>)}</div></section>
          <section><SectionTitle>What you dress for</SectionTitle><div className="flex flex-wrap gap-2">{OCCASIONS.map((o) => <Chip key={o} on={p.occasions.includes(o)} onClick={() => set({ occasions: flip(p.occasions, o) })}>{o}</Chip>)}</div></section>
          <Field label="In your own words" hint="The Claude stylist reads this. The built-in rules do not.">{(x) => <textarea {...x} rows={4} className="field" maxLength={600} placeholder="I walk a lot and feel the cold. No high heels." value={p.about} onChange={(e) => set({ about: e.target.value })} />}</Field>
          <div className="grid content-start gap-6"><PlacePicker value={p} onChange={(v) => set(v)} /><Field label={`Warn me when an outfit repeats within ${p.repeatDays} day${p.repeatDays === 1 ? "" : "s"}`} hint={p.repeatDays ? undefined : "Repeat warnings are off."}>{(x) => <input {...x} type="range" min={0} max={30} value={p.repeatDays} onChange={(e) => set({ repeatDays: Number(e.target.value) })} className="w-full max-w-md accent-chalk" />}</Field></div>
        </div>
        <section className="rounded-md bg-tile p-5 sm:p-7"><SectionTitle>What the stylist has learned</SectionTitle>
          {learned.likes + learned.dislikes || learned.colors.length ? <><p className="max-w-[62ch] text-soft">From {learned.likes} liked and {learned.dislikes} turned-down outfits, plus your favourites and what you wear. Your centre of gravity is {FORMALITY[Math.round(learned.formality)].toLowerCase()}.</p>
            <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">{([["Reaches for", learned.colors, true], ["Holds back on", learned.notColors, true], ["Pieces that work for you", learned.types, false], ["Pieces it suggests less", learned.notTypes, false]] as const).filter(([, l]) => l.length).map(([k, l, c]) => <div key={k}><dt className="mb-2 text-[13px] text-faint">{k}</dt><dd className="flex flex-wrap gap-x-4 gap-y-1.5">{l.map((x) => <span key={x} className="flex items-center gap-2">{c && <Swatch hex={COLORS[x as ColorFamily]} className="size-4" />}{x}</span>)}</dd></div>)}</dl>
            <Button size="sm" look="line" className="mt-6" onClick={async () => { if (await confirm({ title: "Forget your reactions?", body: "Every thumbs up and down is deleted. Favourites and wear history stay and still count.", yes: "Forget them", danger: true })) void act("reset", () => api("stylist/feedback", { method: "DELETE" }), "Reactions cleared"); }}>Forget my reactions</Button></>
            : <p className="max-w-[56ch] text-soft">Nothing yet. Give a few suggestions a thumbs up or down and later ones shift towards what you like. One reaction nudges, several persuade.</p>}</section>
        <Boards boards={boards} />
        <section><SectionTitle href="/studio" link="All outfits">Favourite outfits</SectionTitle>{favs.length ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">{favs.map((l) => <Link key={l.id} href={`/studio/${l.id}`}><Flatlay pieces={l.pieces} background={l.background} /><span className="mt-1.5 block truncate text-[14px]">{l.name}</span></Link>)}</div> : <p className="text-soft">Tap the heart on an outfit in the studio and it shows up here.</p>}</section>
      </div>
      {dirty && <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-5 md:bottom-6 md:pl-60"><div className="flex animate-[pop_.2s_var(--ease-out)] items-center gap-4 rounded-md bg-ink py-2 pr-2 pl-5 text-paper shadow-lift"><span className="text-[14px]">Unsaved changes</span><Button size="sm" look="chalk" busy={busy === "save"} onClick={save}>Save my style</Button></div></div>}
    </>
  );
}
function Boards({ boards }: { boards: Board[] }) {
  const { act, api, busy } = useAct();
  const { confirm, toast } = useUi();
  const [adding, setAdding] = useState(false), [name, setName] = useState(""), [pin, setPin] = useState<{ board: string; note: string; color: string | null } | null>(null), [up, setUp] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null), target = useRef("");
  const upload = async (files: File[]) => { const id = target.current; setUp(id); for (const f of files.slice(0, 12)) try { const imageId = await send(await toBlob(await loadPhoto(f), "image/jpeg", 0.88)); await api(`boards/${id}`, { json: { imageId } }); } catch (e) { toast(messageOf(e), { bad: true }); } setUp(null); await act("r", async () => undefined); };
  return <section><div className="mb-4 flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Inspiration boards</h2>{boards.length > 0 && <Button size="sm" look="line" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />New board</Button>}</div>
    {boards.length ? <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">{boards.map((b) => <div key={b.id}><div className="mb-2.5 flex items-center"><h3 className="display flex-1 truncate text-[1.5rem]">{b.name}</h3><IconButton label={`Add photos to ${b.name}`} disabled={up === b.id} onClick={() => { target.current = b.id; file.current?.click(); }}><ImagePlus className="size-[18px]" /></IconButton><IconButton label={`Add a colour or note to ${b.name}`} onClick={() => setPin({ board: b.id, note: "", color: null })}><Plus className="size-[18px]" /></IconButton><IconButton label={`Delete ${b.name}`} onClick={async () => { if (await confirm({ title: `Delete “${b.name}”?`, body: "The board and everything pinned to it will be deleted.", yes: "Delete board", danger: true })) void act("db", () => api(`boards/${b.id}`, { method: "DELETE" }), "Board deleted"); }}><Trash2 className="size-4" /></IconButton></div>
      {b.pins.length || up === b.id ? <div className="columns-3 gap-2 sm:columns-4 lg:columns-3 xl:columns-4">{b.pins.map((x) => <figure key={x.id} className="group relative mb-2 break-inside-avoid overflow-hidden rounded-md bg-tile">{x.image ? <Pic src={x.image} alt={x.note || "Pinned picture"} className="w-full" /> : x.colorHex ? <span className="block aspect-square" style={{ background: x.colorHex }} /> : null}{x.note && <figcaption className={x.image || x.colorHex ? "p-2.5 text-[13px]" : "display p-4 text-[1.15rem] leading-snug"}>{x.note}</figcaption>}<button type="button" aria-label="Remove pin" onClick={() => act("dp", () => api(`pins/${x.id}`, { method: "DELETE" }))} className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-paper/90 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"><X className="size-3.5" /></button></figure>)}{up === b.id && <div className="skeleton mb-2 h-32 rounded-md" role="status" aria-label="Adding photos" />}</div> : <div className="stitch-box rounded-md p-8 text-center text-[14px] text-soft">Pin photos, colours or a line you like.</div>}</div>)}</div>
      : <Empty title="Collect what you are drawn to" action={<Button look="line" onClick={() => setAdding(true)}>Start a board</Button>}>Photos, colours, a phrase. A board helps you spot what you keep coming back to.</Empty>}
    <input ref={file} type="file" accept="image/*" multiple hidden aria-label="Add photos to board" onChange={(e) => { if (e.target.files?.length) void upload([...e.target.files]); e.target.value = ""; }} />
    <Dialog open={adding} onClose={() => setAdding(false)} title="New board" footer={<Button busy={busy === "nb"} disabled={!name.trim()} onClick={async () => { if (await act("nb", () => api("boards", { json: { name } }))) { setAdding(false); setName(""); } }}>Create board</Button>}><Field label="Name">{(x) => <input {...x} className="field" maxLength={40} value={name} placeholder="Quiet winter" onChange={(e) => setName(e.target.value)} />}</Field></Dialog>
    <Dialog open={!!pin} onClose={() => setPin(null)} title="Pin a colour or note" footer={<Button busy={busy === "ap"} disabled={!pin?.color && !pin?.note.trim()} onClick={async () => { if (await act("ap", () => api(`boards/${pin!.board}`, { json: { note: pin!.note, colorHex: pin!.color } }))) setPin(null); }}>Pin it</Button>}>{pin && <div className="grid gap-5"><Field label="Note" optional>{(x) => <input {...x} className="field" maxLength={200} value={pin.note} onChange={(e) => setPin({ ...pin, note: e.target.value })} />}</Field><div className="flex items-center gap-3"><label className="flex items-center gap-3 text-[14px]"><input type="color" value={pin.color ?? "#b98a55"} onChange={(e) => setPin({ ...pin, color: e.target.value })} className="h-11 w-16 cursor-pointer rounded-md border border-line bg-paper p-1" />{pin.color ?? "Pick a colour"}</label>{pin.color && <Button size="sm" look="quiet" onClick={() => setPin({ ...pin, color: null })}>No colour</Button>}</div></div>}</Dialog>
  </section>;
}
