"use client";
import clsx from "clsx";
import { ArrowLeft, BringToFront, LayoutGrid, Plus, Redo2, RotateCw, Search, SendToBack, SlidersHorizontal, Trash2, Undo2, WandSparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointer } from "react";
import { messageOf } from "@/lib/api";
import { seasonOf } from "@/lib/dates";
import { CATEGORIES, OCCASIONS, slotOf } from "@/lib/domain";
import { autoLayout, spotFor } from "@/lib/layout";
import { defaultContext, suggest } from "@/lib/styling/engine";
import type { Garment, Look, Piece, Placed } from "@/lib/types";
import { useAct, useData } from "./data";
import { GROUNDS, Pic, Thumb } from "./garment";
import { CollectionPicker } from "./outfits";
import { Button, Chip, Dialog, Field, IconButton, useUi } from "./ui";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Drag = { mode: "move" | "size"; id: string; sx: number; sy: number; from: Placed; angle: number; dist: number; moved: boolean };

export function Studio({ look }: { look: Look | null }) {
  const { items, byId, today, profile, refresh, collections } = useData();
  const { api } = useAct();
  const { toast, confirm } = useUi();
  const router = useRouter(), params = useSearchParams();
  const [pieces, setPieces] = useState<Placed[]>(() => {
    if (look) return look.pieces.filter((p) => byId.has(p.itemId));
    const ids = (params.get("items") ?? "").split(",").filter((i) => byId.has(i));
    return autoLayout([...new Set(ids)].map((i) => byId.get(i)!));
  });
  const [past, setPast] = useState<Placed[][]>([]), [future, setFuture] = useState<Placed[][]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [meta, setMeta] = useState({ name: look?.name ?? params.get("title") ?? "", notes: look?.notes ?? "", occasions: look?.occasions ?? (params.get("occasion") ? [params.get("occasion")!] : []), tags: look?.tags ?? [], background: look?.background ?? "wall", favourite: look?.favourite ?? false, collectionIds: look?.collectionIds ?? [] });
  const [dirty, setDirty] = useState(!look && pieces.length > 0);
  const [cat, setCat] = useState("All"), [q, setQ] = useState(""), [details, setDetails] = useState(false), [tagText, setTagText] = useState(""), [saving, setSaving] = useState(false);
  const [guide, setGuide] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const [ghost, setGhost] = useState<{ item: Garment; x: number; y: number; over: boolean } | null>(null);
  const live = useRef(pieces);
  live.current = pieces;

  const commit = useCallback((next: Placed[], before = live.current) => { setPast((p) => [...p.slice(-60), before]); setFuture([]); setPieces(next); setDirty(true); }, []);
  const change = (p: Partial<typeof meta>) => { setMeta((m) => ({ ...m, ...p })); setDirty(true); };
  const undo = useCallback(() => setPast((p) => { if (!p.length) return p; setFuture((f) => [live.current, ...f]); setPieces(p.at(-1)!); setDirty(true); return p.slice(0, -1); }), []);
  const redo = useCallback(() => setFuture((f) => { if (!f.length) return f; setPast((p) => [...p, live.current]); setPieces(f[0]); setDirty(true); return f.slice(1); }), []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z" || (e.target as HTMLElement).closest("input,textarea,dialog")) return; e.preventDefault(); (e.shiftKey ? redo : undo)(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [undo, redo]);

  const top = () => live.current.reduce((n, p) => Math.max(n, p.z), 0) + 1;
  const add = (item: Garment, at?: { x: number; y: number }) => {
    if (live.current.some((p) => p.itemId === item.id)) { setSel(item.id); return; }
    if (live.current.length >= 24) { toast("An outfit holds up to 24 pieces."); return; }
    commit([...live.current, { itemId: item.id, z: top(), ...spotFor(item.subtype, live.current.length), ...at }]);
    setSel(item.id);
  };
  const edit = (id: string, p: Partial<Placed>) => commit(live.current.map((x) => (x.itemId === id ? { ...x, ...p } : x)));
  const remove = (id: string) => { commit(live.current.filter((x) => x.itemId !== id)); setSel(null); };
  const toFront = (id: string) => edit(id, { z: top() });
  const toBack = (id: string) => commit(live.current.map((x) => ({ ...x, z: x.itemId === id ? 0 : x.z + 1 })));

  // Moving, sizing and turning pieces on the canvas.
  const grab = (e: RPointer, id: string, mode: Drag["mode"]) => {
    if (e.button) return;
    e.stopPropagation();
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const from = live.current.find((p) => p.itemId === id)!, r = canvas.current!.getBoundingClientRect();
    const cx = r.left + from.x * r.width, cy = r.top + from.y * r.height;
    setSel(id);
    canvas.current!.setPointerCapture(e.pointerId);
    drag.current = { mode, id, sx: e.clientX, sy: e.clientY, from, angle: Math.atan2(e.clientY - cy, e.clientX - cx), dist: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, moved: false };
    before.current = live.current;
  };
  const before = useRef(pieces);
  const pinch = useRef<{ id: string; from: Placed; d: number; a: number } | null>(null);
  const move = (e: RPointer) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = canvas.current!.getBoundingClientRect();
    const two = [...touches.current.values()];
    if (two.length === 2 && sel) {
      const d = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y), a = Math.atan2(two[1].y - two[0].y, two[1].x - two[0].x);
      const p0 = (pinch.current ??= { id: sel, from: live.current.find((p) => p.itemId === sel)!, d, a });
      if (drag.current) drag.current.moved = true;
      setPieces((l) => l.map((p) => (p.itemId === p0.id ? { ...p, w: clamp((p0.from.w * d) / p0.d, 0.05, 1.3), rotation: p0.from.rotation + ((a - p0.a) * 180) / Math.PI } : p)));
      return;
    }
    const g = drag.current;
    if (!g || pinch.current) return;
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 3) return;
    g.moved = true;
    if (g.mode === "move") {
      let x = clamp(g.from.x + (e.clientX - g.sx) / r.width, 0, 1);
      const y = clamp(g.from.y + (e.clientY - g.sy) / r.height, 0, 1);
      const snap = Math.abs(x - 0.5) < 0.012;
      if (snap) x = 0.5;
      setGuide(snap);
      setPieces((l) => l.map((p) => (p.itemId === g.id ? { ...p, x, y } : p)));
    } else {
      const cx = r.left + g.from.x * r.width, cy = r.top + g.from.y * r.height;
      let rotation = g.from.rotation + ((Math.atan2(e.clientY - cy, e.clientX - cx) - g.angle) * 180) / Math.PI;
      rotation = ((rotation + 540) % 360) - 180;
      if (Math.abs(rotation) < 4) rotation = 0;
      const w = clamp((g.from.w * Math.hypot(e.clientX - cx, e.clientY - cy)) / g.dist, 0.05, 1.3);
      setPieces((l) => l.map((p) => (p.itemId === g.id ? { ...p, w, rotation } : p)));
    }
  };
  const drop = (e: RPointer) => {
    touches.current.delete(e.pointerId);
    if (touches.current.size) return;
    if (drag.current?.moved || pinch.current) { const was = before.current; setPast((p) => [...p.slice(-60), was]); setFuture([]); setDirty(true); }
    drag.current = null; pinch.current = null; setGuide(false);
  };
  const keys = (e: KeyboardEvent, p: Placed) => {
    const s = e.shiftKey ? 0.05 : 0.01;
    const m: Record<string, () => void> = {
      ArrowLeft: () => edit(p.itemId, { x: clamp(p.x - s, 0, 1) }), ArrowRight: () => edit(p.itemId, { x: clamp(p.x + s, 0, 1) }), ArrowUp: () => edit(p.itemId, { y: clamp(p.y - s, 0, 1) }), ArrowDown: () => edit(p.itemId, { y: clamp(p.y + s, 0, 1) }),
      "+": () => edit(p.itemId, { w: clamp(p.w * 1.06, 0.05, 1.3) }), "=": () => edit(p.itemId, { w: clamp(p.w * 1.06, 0.05, 1.3) }), "-": () => edit(p.itemId, { w: clamp(p.w / 1.06, 0.05, 1.3) }), r: () => edit(p.itemId, { rotation: ((p.rotation + 15 + 180) % 360) - 180 }),
      "]": () => toFront(p.itemId), "[": () => toBack(p.itemId), Delete: () => remove(p.itemId), Backspace: () => remove(p.itemId), Escape: () => setSel(null),
    };
    if (m[e.key]) { e.preventDefault(); m[e.key](); }
  };

  // Dragging a piece in from the tray. A tap or click adds it too.
  const pull = (e: RPointer, item: Garment) => {
    if (e.button) return;
    const sx = e.clientX, sy = e.clientY, touch = e.pointerType !== "mouse";
    let on = false;
    const inside = (x: number, y: number) => { const r = canvas.current!.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; };
    const mv = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) > (touch ? 10 : 5)) on = true;
      if (on) setGhost({ item, x: ev.clientX, y: ev.clientY, over: inside(ev.clientX, ev.clientY) });
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", mv); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
      setGhost(null);
      if (on) dragged.current = true;
      if (on && ev.type === "pointerup" && inside(ev.clientX, ev.clientY)) { const r = canvas.current!.getBoundingClientRect(); add(item, { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }); }
      setTimeout(() => { dragged.current = false; }, 0);
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", end); addEventListener("pointercancel", end);
  };
  const dragged = useRef(false);

  const tray = useMemo(() => items.filter((i) => i.status !== "archived" && (cat === "All" || i.category === cat) && `${i.name} ${i.brand} ${i.colorName} ${i.subtype}`.toLowerCase().includes(q.toLowerCase())), [items, cat, q]);
  const slots = pieces.map((p) => slotOf(byId.get(p.itemId)?.subtype ?? ""));
  const missing = !pieces.length ? null : !slots.includes("shoes") && (slots.includes("bottom") || slots.includes("onepiece")) ? "No shoes yet" : !slots.includes("onepiece") && !slots.includes("bottom") && slots.some((s) => ["top", "mid", "outer"].includes(s)) ? "No bottom yet" : !slots.includes("onepiece") && !slots.some((s) => ["top", "mid"].includes(s)) && slots.includes("bottom") ? "No top yet" : null;
  const finishLook = () => {
    const pool: Piece[] = items.filter((i) => i.status === "available" || pieces.some((p) => p.itemId === i.id));
    const have = pieces.map((p) => byId.get(p.itemId)!);
    const formality = have.length ? have.reduce((n, g) => n + g.formality, 0) / have.length : profile.formality ?? 3;
    const [s] = suggest(pool, { count: 1, occasion: meta.occasions[0] ?? "Everyday", formality, season: seasonOf(today, profile.latitude), include: have.map((g) => g.id) }, { ...defaultContext(today), repeatDays: profile.repeatDays, lovedColors: profile.lovedColors, avoidedColors: profile.avoidedColors, fits: profile.fits });
    if (!s) { toast("Your closet has nothing that completes this one."); return; }
    commit(autoLayout([...new Set([...have.map((g) => g.id), ...s.itemIds])].map((i) => byId.get(i)!)));
    setSel(null);
    if (!meta.name) change({ name: s.title });
  };
  const addTag = () => { const t = tagText.trim().replace(/^#/, "").toLowerCase().slice(0, 24); if (t && !meta.tags.includes(t) && meta.tags.length < 12) change({ tags: [...meta.tags, t] }); setTagText(""); };
  async function save() {
    if (!pieces.length) { toast("Add at least one piece first."); return; }
    const lead = byId.get(pieces[0].itemId)!;
    const body = { ...meta, name: meta.name.trim() || `${lead.colorName} ${lead.subtype.toLowerCase()} outfit`, source: look?.source ?? (params.get("items") ? "stylist" : "studio"), pieces: [...pieces].sort((a, b) => a.z - b.z).map((p, z) => ({ ...p, z })) };
    setSaving(true);
    try {
      const { id } = look ? await api<{ id: string }>(`outfits/${look.id}`, { method: "PUT", json: body }) : await api<{ id: string }>("outfits", { json: body });
      setDirty(false); refresh(); toast("Outfit saved");
      if (look) router.push("/studio"); else router.replace(`/studio?new=${id}`);
    } catch (e) { toast(messageOf(e), { bad: true }); }
    setSaving(false);
  }
  const leave = async () => { if (!dirty || (await confirm({ title: "Leave without saving?", body: "Changes to this outfit will be lost.", yes: "Leave", danger: true }))) router.push("/studio"); };
  const picked = pieces.find((p) => p.itemId === sel);

  const info = (
    <div className="grid gap-5">
      <Field label="Name">{(p) => <input {...p} className="field" maxLength={80} value={meta.name} placeholder="Sunday market" onChange={(e) => change({ name: e.target.value })} />}</Field>
      <fieldset><legend className="mb-2 text-[13px] font-medium">Backdrop</legend><div className="flex flex-wrap gap-1.5">{Object.entries(GROUNDS).map(([k, g]) => <button key={k} type="button" aria-label={g.label} title={g.label} aria-pressed={meta.background === k} onClick={() => change({ background: k })} className={clsx("size-9 rounded-full border-[1.5px] p-0.5", meta.background === k ? "border-chalk" : "border-transparent hover:border-ink/25")}><span className="block size-full rounded-full ring-1 ring-ink/15 ring-inset" style={{ background: k === "grid" ? "repeating-linear-gradient(0deg,#b9c5c8 0 1px,#e7eded 1px 6px)" : g.css }} /></button>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-[13px] font-medium">Occasions</legend><div className="flex flex-wrap gap-1.5">{OCCASIONS.map((o) => <Chip key={o} className="h-8! px-3!" on={meta.occasions.includes(o)} onClick={() => change({ occasions: meta.occasions.includes(o) ? meta.occasions.filter((x) => x !== o) : [...meta.occasions, o].slice(0, 8) })}>{o}</Chip>)}</div></fieldset>
      <Field label="Tags" hint={meta.tags.length ? undefined : "Press Enter after each one."}>{(p) => <div>{meta.tags.length > 0 && <div className="mb-2 flex flex-wrap gap-1.5">{meta.tags.map((t) => <Chip key={t} className="h-8! px-3!" aria-label={`Remove tag ${t}`} onClick={() => change({ tags: meta.tags.filter((x) => x !== t) })}>#{t} <span aria-hidden>×</span></Chip>)}</div>}<input {...p} className="field" value={tagText} maxLength={24} onChange={(e) => setTagText(e.target.value)} onBlur={addTag} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }} /></div>}</Field>
      {collections.length > 0 && <fieldset><legend className="mb-2 text-[13px] font-medium">Collections</legend><CollectionPicker selected={meta.collectionIds} onChange={(ids) => change({ collectionIds: ids })} /></fieldset>}
      <Field label="Notes">{(p) => <textarea {...p} rows={4} className="field" maxLength={2000} value={meta.notes} placeholder="Cuff the sleeves. Needs the good socks." onChange={(e) => change({ notes: e.target.value })} />}</Field>
    </div>
  );
  return (
    <div className="flex h-dvh flex-col overflow-hidden max-md:fixed max-md:inset-0 max-md:z-40 max-md:bg-wall">
      <header className="flex h-15 shrink-0 items-center gap-1 border-b border-line px-2 sm:px-4">
        <IconButton label="Back to outfits" onClick={leave}><ArrowLeft className="size-5" /></IconButton>
        <input aria-label="Outfit name" className="min-w-0 flex-1 truncate bg-transparent px-1 text-[16px] font-medium placeholder:text-faint focus:outline-none" placeholder="Name this outfit" maxLength={80} value={meta.name} onChange={(e) => change({ name: e.target.value })} />
        <IconButton label="Undo" onClick={undo} disabled={!past.length}><Undo2 className="size-[18px]" /></IconButton><IconButton label="Redo" onClick={redo} disabled={!future.length} className="max-xs:hidden!"><Redo2 className="size-[18px]" /></IconButton>
        <IconButton label="Outfit details" className="xl:hidden!" onClick={() => setDetails(true)}><SlidersHorizontal className="size-[18px]" /></IconButton>
        <Button className="ml-1" busy={saving} onClick={save}>Save</Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <section aria-label="Your clothes" className="flex shrink-0 flex-col border-line max-md:border-t md:w-60 md:border-r lg:w-72">
          <div className="flex gap-2 p-2.5 pb-0 md:block md:p-4 md:pb-0"><label className="relative block max-md:hidden"><span className="sr-only">Search clothes</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" className="field pl-9" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <div className="no-bar flex gap-1.5 overflow-x-auto md:mt-3">{["All", ...CATEGORIES.filter((c) => items.some((i) => i.category === c && i.status !== "archived"))].map((c) => <Chip key={c} className="h-8! px-3!" on={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div></div>
          <div className="no-bar flex min-h-0 gap-2 overflow-auto overscroll-contain p-2.5 pb-[max(.625rem,env(safe-area-inset-bottom))] md:grid md:flex-1 md:auto-rows-min md:grid-cols-2 md:gap-2.5 md:p-4">
            {tray.map((g) => { const used = pieces.some((p) => p.itemId === g.id); return (
              <button key={g.id} type="button" title={g.name} aria-label={`${used ? "Select" : "Add"} ${g.name}`} onPointerDown={(e) => pull(e, g)} onClick={() => { if (!dragged.current) add(g); }} onDragStart={(e) => e.preventDefault()} className={clsx("relative w-22 shrink-0 touch-pan-x select-none md:w-auto md:touch-pan-y", used && "opacity-45")}><Thumb item={g} className="w-full transition-colors hover:bg-paper" /><span className="mt-1 block truncate text-left text-[12px] text-soft">{g.name}</span></button>); })}
            {!tray.length && <p className="col-span-2 py-4 text-[14px] text-soft">{items.length ? "Nothing matches." : "Your closet is empty. Add clothes first."}</p>}
          </div>
        </section>

        <section aria-label="Canvas" className="relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center p-3 md:p-6" onPointerDown={() => setSel(null)}>
          <div className="grid min-h-0 w-full flex-1 place-items-center" style={{ containerType: "size" }}>
            <div ref={canvas} data-testid="canvas" onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerDown={(e) => { if (sel && drag.current) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} style={{ background: GROUNDS[meta.background]?.css, containerType: "size" }} className={clsx("relative aspect-4/5 w-[min(100cqw,80cqh)] touch-none rounded-md shadow-lift transition-[background] select-none", ghost?.over && "ring-2 ring-chalk")}>
            {guide && <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-chalk" />}
            {!pieces.length && <div className="pointer-events-none absolute inset-4 grid place-items-center rounded-md border-[1.5px] border-dashed border-chalk/45 text-center"><p className="display max-w-[11ch] text-[clamp(1.5rem,9cqw,2.6rem)] text-ink/60">Drag something in to begin</p></div>}
            {pieces.map((p) => { const g = byId.get(p.itemId); if (!g) return null; const on = sel === p.itemId; return (
              <div key={p.itemId} role="button" tabIndex={0} aria-label={`${g.name}. Arrow keys move, plus and minus resize, R turns, Delete removes.`} aria-pressed={on} data-piece={g.name} onPointerDown={(e) => grab(e, p.itemId, "move")} onFocus={() => { if (!drag.current) setSel(p.itemId); }} onKeyDown={(e) => keys(e, p)}
                className="absolute cursor-grab outline-none active:cursor-grabbing" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, zIndex: on ? 900 : p.z, transform: `translate(-50%,-50%) rotate(${p.rotation}deg)` }}>
                <Pic src={g.image} alt="" eager className="pointer-events-none w-full drop-shadow-[0_8px_10px_rgb(20_22_27/.2)]" />
                {on && <><span aria-hidden className="pointer-events-none absolute -inset-1.5 border-[1.5px] border-dashed border-chalk" /><span onPointerDown={(e) => grab(e, p.itemId, "size")} title="Drag to resize and turn" className="absolute -right-5 -bottom-5 grid size-9 cursor-nwse-resize touch-none place-items-center rounded-full"><span className="grid size-6 place-items-center rounded-full bg-chalk text-white shadow"><RotateCw className="size-3.5" aria-hidden /></span></span></>}
              </div>); })}
            </div>
          </div>
          <div onPointerDown={(e) => e.stopPropagation()} className="mt-3 flex h-11 shrink-0 items-center gap-1 rounded-md bg-paper px-1.5 shadow-lift md:mt-4">
            {picked ? <><span className="max-w-32 truncate px-2 text-[13px] font-medium max-sm:hidden sm:max-w-48">{byId.get(picked.itemId)?.name}</span><IconButton label="Bring to front" onClick={() => toFront(picked.itemId)}><BringToFront className="size-[18px]" /></IconButton><IconButton label="Send to back" onClick={() => toBack(picked.itemId)}><SendToBack className="size-[18px]" /></IconButton><IconButton label="Turn" onClick={() => edit(picked.itemId, { rotation: ((picked.rotation + 15 + 180) % 360) - 180 })}><RotateCw className="size-[18px]" /></IconButton><IconButton label="Bigger" onClick={() => edit(picked.itemId, { w: clamp(picked.w * 1.12, 0.05, 1.3) })}><Plus className="size-[18px]" /></IconButton><IconButton label="Smaller" onClick={() => edit(picked.itemId, { w: clamp(picked.w / 1.12, 0.05, 1.3) })}><span aria-hidden className="text-xl leading-none">−</span></IconButton><IconButton label="Take off the canvas" onClick={() => remove(picked.itemId)}><Trash2 className="size-[18px]" /></IconButton></>
              : <><Button size="sm" look="quiet" onClick={finishLook}><WandSparkles className="size-4" aria-hidden />{pieces.length ? "Finish the look" : "Start me off"}</Button><Button size="sm" look="quiet" disabled={!pieces.length} onClick={() => commit(autoLayout(pieces.map((p) => byId.get(p.itemId)!)))}><LayoutGrid className="size-4" aria-hidden />Tidy</Button>{missing && <span className="pr-2 pl-1 text-[13px] text-warn">{missing}</span>}</>}
          </div>
        </section>
        <aside aria-label="Outfit details" className="hidden w-80 shrink-0 overflow-y-auto border-l border-line p-5 xl:block">{info}</aside>
      </div>
      {ghost && <span aria-hidden className="pointer-events-none fixed z-50 w-32 -translate-x-1/2 -translate-y-1/2 opacity-90" style={{ left: ghost.x, top: ghost.y }}><img src={ghost.item.image} alt="" className="w-full drop-shadow-xl" /></span>}
      <Dialog open={details} onClose={() => setDetails(false)} title="Outfit details" side footer={<Button onClick={() => setDetails(false)}>Done</Button>}>{info}</Dialog>
    </div>
  );
}
