"use client";
import clsx from "clsx";
import { Check, ExternalLink, Minus, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api as call, ApiError, messageOf } from "@/lib/api";
import { COLORS, type ColorFamily } from "@/lib/color";
import { hintFromName } from "@/lib/cutout";
import { fmt } from "@/lib/dates";
import { SUBTYPES, SUBTYPE_NAMES } from "@/lib/domain";
import { autoLayout } from "@/lib/layout";
import { money, parseMoney, plainMoney } from "@/lib/money";
import type { Gap } from "@/lib/styling/shopping";
import type { Tags } from "@/server/tagging";
import type { WishView } from "@/server/wishlist";
import { useAct, useData } from "./data";
import { GROUNDS, Pic, Thumb } from "./garment";
import { blankGarment, GarmentForm, toPayload, type GarmentValues } from "./garment-form";
import { PhotoDrop, preparePhoto, send } from "./photo";
import { Button, Dialog, Empty, Field, Hanger, IconButton, LinkButton, PageHead, SectionTitle, useUi } from "./ui";

const TONE = { "Worth it": "bg-good text-white", "Think it over": "bg-warn-soft text-warn", "Skip it": "bg-bad-soft text-bad" };
type Form = { id?: string; v: GarmentValues; url: string; imageId?: string | null; image?: string };

export function Wishlist({ wishes, gaps, duplicates }: { wishes: WishView[]; gaps: Gap[]; duplicates: string[][] }) {
  const { profile, byId, services, items, today } = useData();
  const { act, busy, api } = useAct();
  const { toast, confirm } = useUi();
  const [form, setForm] = useState<Form | null>(null), [errors, setErrors] = useState<Record<string, string>>({}), [working, setWorking] = useState(false), [openId, setOpen] = useState<string | null>(null), [buy, setBuy] = useState<{ w: WishView; price: string; size: string; day: string } | null>(null);
  const wanted = wishes.filter((w) => w.status === "wanted"), bought = wishes.filter((w) => w.status === "purchased");
  const cash = (n: number | null) => money(n, profile.currency);
  const total = wanted.reduce((n, w) => n + (w.price ?? 0), 0);
  const open = wishes.find((w) => w.id === openId);
  const start = (g?: Gap) => { setErrors({}); const v = blankGarment(); if (g) { const x = SUBTYPES[g.suggestion.subtype]; Object.assign(v, { name: g.suggestion.name.replace(/^An? /, "").replace(/^./, (c) => c.toUpperCase()), subtype: g.suggestion.subtype, colorName: g.suggestion.color, colorHex: COLORS[g.suggestion.color as ColorFamily], formality: x.formality, warmth: x.warmth }); } setForm({ v, url: "" }); };
  const edit = (w: WishView) => { setErrors({}); setOpen(null); setForm({ id: w.id, url: w.url, imageId: w.imageId, image: w.image, v: { ...blankGarment(), ...w, priceText: plainMoney(w.price, profile.currency), size: "", purchasedOn: "", priorWears: "" } }); };
  async function photo([file]: File[]) {
    setWorking(true);
    try {
      const p = await preparePhoto(file, services.removeBg);
      const imageId = p.cut.method === "none" ? await send(p.original) : await send(p.cut.blob, true);
      setForm((f) => f && { ...f, imageId, image: `/api/images/${imageId}` });
      const tags = await call<Tags>(`images/${imageId}/tags`, { method: "POST" }).catch(() => null);
      if (tags) setForm((f) => { if (!f) return f; const subtype = f.v.subtype || tags.subtype || hintFromName(file.name, SUBTYPE_NAMES) || ""; const s = SUBTYPES[subtype]; return { ...f, v: { ...f.v, subtype, name: f.v.name || tags.name || "", colorName: tags.colorName, colorHex: tags.colorHex, accents: tags.accents, pattern: tags.pattern ?? f.v.pattern, material: tags.material ?? f.v.material, brand: f.v.brand || tags.brand || "", formality: tags.formality ?? s?.formality ?? f.v.formality, warmth: tags.warmth ?? s?.warmth ?? f.v.warmth } }; });
    } catch (e) { toast(messageOf(e), { bad: true }); }
    setWorking(false);
  }
  async function save() {
    if (!form) return;
    if (!form.v.subtype) { setErrors({ subtype: "Choose what kind of piece this is" }); return; }
    const { size: _s, purchasedOn: _p, priorWears: _w, ...body } = toPayload(form.v, profile.currency);
    const r = await act("save", async () => { try { return await api<{ id?: string }>(form.id ? `wishlist/${form.id}` : "wishlist", { method: form.id ? "PATCH" : "POST", json: { ...body, url: form.url.trim(), ...(form.imageId ? { imageId: form.imageId } : {}) } }); } catch (e) { if (e instanceof ApiError) setErrors(e.fields); throw e; } }, form.id ? "Saved" : "Added. Here is how it fits.");
    if (r) { setForm(null); setOpen(form.id ?? r.id ?? null); }
  }
  const remove = async (w: WishView) => { if (await confirm({ title: "Remove from wishlist?", body: `${w.name} will be removed.${w.status === "purchased" ? " The piece in your closet stays." : ""}`, yes: "Remove", danger: true })) { setOpen(null); void act("rm", () => api(`wishlist/${w.id}`, { method: "DELETE" }), "Removed"); } };
  return (
    <>
      <PageHead title="Wishlist" sub={wanted.length ? `${wanted.length} piece${wanted.length > 1 ? "s" : ""} you are thinking about${total ? `, ${cash(total)} in all` : ""}` : "Check a purchase against your closet before you make it."}><Button onClick={() => start()}><Plus className="size-4" aria-hidden />Add a wish</Button></PageHead>
      {wanted.length ? <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">{wanted.map((w) => <button key={w.id} type="button" onClick={() => setOpen(w.id)} className="group text-left"><span className="relative block aspect-4/5 overflow-hidden rounded-md bg-tile group-hover:bg-paper"><Pic src={w.image} alt={w.name} className="absolute inset-0 size-full object-contain p-[12%] transition-transform duration-500 group-hover:scale-[1.04]" />{items.length > 0 && <span className={clsx("absolute bottom-2.5 left-2.5 rounded-sm px-2 py-1 text-[12px] font-medium", TONE[w.result.verdict])}>{w.result.verdict}</span>}</span><span className="mt-2.5 block truncate font-medium">{w.name}</span><span className="block truncate text-[13px] text-faint">{[cash(w.price), items.length > 0 && `${w.result.newOutfits} outfits`].filter(Boolean).join(", ") || w.brand}</span></button>)}</div>
        : <Empty art={<Hanger />} title="Thinking of buying something?" action={<Button onClick={() => start()}><Plus className="size-4" aria-hidden />Add a wish</Button>}>Add it here first. You will see which of your clothes it works with, whether you already own something like it, and if it fills a real gap.</Empty>}

      <div className="mt-16 grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <section><SectionTitle>Gaps in your wardrobe</SectionTitle>{gaps.length ? <ul>{gaps.map((g) => <li key={g.key} className="flex items-center gap-4 border-b border-line py-3.5"><span className="min-w-0 flex-1"><b className="font-medium">{g.title}</b><span className="block text-[14px] text-soft">{g.why}</span></span><Button size="sm" look="line" onClick={() => start(g)}>Add wish</Button></li>)}</ul> : <p className="text-soft">{items.length < 5 ? "Add at least five pieces to your closet to see what is missing." : "Your closet covers the usual ground: weather, work and dressing up."}</p>}</section>
        <section><SectionTitle>Near duplicates you own</SectionTitle>{duplicates.length ? <ul>{duplicates.map((g) => <li key={g.join()} className="flex items-center gap-3 border-b border-line py-3">{g.slice(0, 3).map((i) => byId.get(i)).filter((x) => !!x).map((x) => <Link key={x.id} href={`/closet?item=${x.id}`} title={x.name}><Thumb item={x} className="size-14" /></Link>)}<span className="text-[14px] text-soft">{g.map((i) => byId.get(i)?.name).filter(Boolean).join(" and ")}</span></li>)}</ul> : <p className="text-soft">None. Every piece brings something of its own.</p>}</section>
        {bought.length > 0 && <section className="lg:col-span-2"><SectionTitle>Bought</SectionTitle><ul className="grid gap-x-14 lg:grid-cols-2">{bought.map((w) => <li key={w.id} className="flex items-center gap-3.5 border-b border-line py-2.5"><span className="grid size-12 place-items-center rounded-md bg-tile"><Pic src={w.image} alt="" className="size-full object-contain p-1.5" /></span><span className="min-w-0 flex-1"><span className="block truncate">{w.name}</span><span className="text-[13px] text-faint">{[w.purchasedOn && fmt(w.purchasedOn, { day: "numeric", month: "short", year: "numeric" }), cash(w.price)].filter(Boolean).join(", ")}</span></span>{w.purchasedItemId && byId.has(w.purchasedItemId) && <Link href={`/closet?item=${w.purchasedItemId}`} className="text-[13px] underline underline-offset-4">In closet</Link>}<IconButton label={`Remove ${w.name} from this list`} onClick={() => remove(w)}><Trash2 className="size-4" /></IconButton></li>)}</ul></section>}
      </div>

      {open && <Dialog open onClose={() => setOpen(null)} title={open.name} wide footer={open.status === "wanted" ? <><IconButton label="Remove" onClick={() => remove(open)}><Trash2 className="size-[18px]" /></IconButton><IconButton label="Edit" onClick={() => edit(open)}><Pencil className="size-[18px]" /></IconButton><span className="flex-1" /><Button onClick={() => { setBuy({ w: open, price: plainMoney(open.price, profile.currency), size: "", day: today }); setOpen(null); }}><ShoppingBag className="size-4" aria-hidden />I bought it</Button></> : undefined}>
        <div className="grid gap-6 sm:grid-cols-[13rem_1fr]"><span className="relative block aspect-4/5 rounded-md bg-tile max-sm:mx-auto max-sm:w-44"><Pic src={open.image} alt={open.name} className="absolute inset-0 size-full object-contain p-[9%]" /></span>
          <div><p className={clsx("inline-block rounded-sm px-2.5 py-1 text-[14px] font-medium", TONE[open.result.verdict])}>{open.result.verdict}</p><p className="mt-2 text-soft">{[open.brand, cash(open.price)].filter(Boolean).join(", ")}{open.url && <a href={open.url} target="_blank" rel="noreferrer noopener" className="ml-2 inline-flex items-center gap-1 underline underline-offset-4">Shop page<ExternalLink className="size-3.5" aria-hidden /></a>}</p>
            <ul className="mt-4 grid gap-2">{open.result.reasons.map((r) => <li key={r.text} className="flex gap-2.5 text-[15px]">{r.good ? <Check className="mt-1 size-4 shrink-0 text-good" aria-label="For" /> : <Minus className="mt-1 size-4 shrink-0 text-bad" aria-label="Against" />}{r.text}</li>)}</ul>
            {open.result.costPerWear && <p className="mt-4 text-[14px] text-soft">Worn as often as your similar pieces ({open.result.costPerWear.wears} times), it would cost about {cash(open.result.costPerWear.amount)} a wear.</p>}{open.notes && <p className="mt-3 text-[14px]">{open.notes}</p>}</div></div>
        {open.result.duplicates.length > 0 && <><h3 className="mt-7 mb-2.5 font-semibold">Similar pieces you own</h3><div className="flex flex-wrap gap-3">{open.result.duplicates.map((d) => { const g = byId.get(d.id); return g && <Link key={d.id} href={`/closet?item=${d.id}`} className="w-24"><Thumb item={g} className="w-full" /><span className="mt-1 block truncate text-[13px]">{g.name}</span></Link>; })}</div></>}
        <h3 className="mt-7 mb-2.5 font-semibold">How you could wear it</h3>
        {open.result.combos.length ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{open.result.combos.map((c) => <Prospect key={c.itemIds.join()} ids={c.itemIds} wish={open} />)}</div> : <p className="text-soft">{items.length ? "No full outfit comes together with it yet." : "Add clothes to your closet to see outfits with this piece."}</p>}
      </Dialog>}
      <Dialog open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit wish" : "Add a wish"} side footer={<><Button look="quiet" onClick={() => setForm(null)}>Cancel</Button><Button busy={busy === "save"} disabled={working} onClick={save}>{form?.id ? "Save" : "Add and check"}</Button></>}>
        {form && <><div className={clsx("mb-6", form.image && "grid grid-cols-[7rem_1fr] gap-4")}>{form.image && <span className="relative aspect-4/5 rounded-md bg-tile"><Pic key={form.image} src={form.image} alt="" className="absolute inset-0 size-full object-contain p-2.5" /></span>}{working ? <div className="skeleton min-h-32 rounded-md" role="status" aria-label="Preparing photo" /> : <PhotoDrop compact onFiles={photo} />}</div>
          <Field label="Link to the shop" optional error={errors.url} className="mb-5">{(p) => <input {...p} type="url" inputMode="url" className="field" placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />}</Field>
          <GarmentForm wish v={form.v} set={(p) => setForm((f) => f && { ...f, v: { ...f.v, ...p } })} errors={errors} /></>}
      </Dialog>
      <Dialog open={!!buy} onClose={() => setBuy(null)} title="Move to your closet" footer={<><Button look="quiet" onClick={() => setBuy(null)}>Cancel</Button><Button busy={busy === "buy"} onClick={async () => { const r = await act("buy", () => api(`wishlist/${buy!.w.id}/buy`, { json: { price: parseMoney(buy!.price, profile.currency), day: buy!.day, size: buy!.size } }), "It is in your closet now"); if (r) setBuy(null); }}>Add to closet</Button></>}>
        {buy && <div className="grid gap-4 sm:grid-cols-3"><Field label={`Price paid, ${profile.currency}`}>{(p) => <input {...p} className="field" inputMode="decimal" value={buy.price} onChange={(e) => setBuy({ ...buy, price: e.target.value.replace(/[^\d.]/g, "") })} />}</Field><Field label="Size">{(p) => <input {...p} className="field" maxLength={20} value={buy.size} onChange={(e) => setBuy({ ...buy, size: e.target.value })} />}</Field><Field label="Bought on">{(p) => <input {...p} type="date" className="field" max={today} value={buy.day} onChange={(e) => e.target.value && setBuy({ ...buy, day: e.target.value })} />}</Field></div>}
      </Dialog>
      {!items.length && wanted.length > 0 && <p className="mt-8 text-center"><LinkButton look="line" href="/closet/add">Add your clothes to get verdicts</LinkButton></p>}
    </>
  );
}
/** An outfit that includes the piece not owned yet, which is outlined so the two are never confused. */
function Prospect({ ids, wish }: { ids: string[]; wish: WishView }) {
  const { byId } = useData();
  const layout = useMemo(() => autoLayout(ids.map((id) => (id === wish.id ? { id, subtype: wish.subtype } : { id, subtype: byId.get(id)?.subtype ?? "Belt" }))), [ids, wish, byId]);
  return <figure><div className="relative aspect-4/5 overflow-hidden rounded-md" style={{ background: GROUNDS.wall.css }}>{layout.map((p) => <span key={p.itemId} className={clsx("absolute", p.itemId === wish.id && "stitch-box rounded-sm p-0.5")} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, zIndex: p.z, transform: "translate(-50%,-50%)" }}><Pic src={p.itemId === wish.id ? wish.image : byId.get(p.itemId)?.image ?? "/blank.svg"} alt="" className="w-full" /></span>)}</div><figcaption className="mt-1.5 text-[13px] text-faint">With {ids.filter((i) => i !== wish.id).slice(0, 2).map((i) => byId.get(i)?.name.toLowerCase()).join(" and ")}</figcaption></figure>;
}
