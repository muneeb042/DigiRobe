"use client";
import { Archive, Check, Heart, Pencil, Shirt, Trash2, WashingMachine } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, messageOf } from "@/lib/api";
import { ago, fmt } from "@/lib/dates";
import { FORMALITY, WARMTH } from "@/lib/domain";
import { money } from "@/lib/money";
import { useAct, useData } from "./data";
import { Flatlay, Pic } from "./garment";
import { fromGarment, GarmentForm, toPayload, type GarmentValues } from "./garment-form";
import { PhotoDrop, preparePhoto, send } from "./photo";
import { Button, Dialog, IconButton, LinkButton, Swatch, useUi } from "./ui";

/** Everything about one piece: facts, wear history, the outfits it is in, and editing. */
export function ItemSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { byId, looks, today, profile, services } = useData();
  const { act, busy, api } = useAct();
  const { confirm, toast } = useUi();
  const [edit, setEdit] = useState<GarmentValues | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<{ imageId: string; originalImageId: string; url: string } | null>(null);
  const [working, setWorking] = useState(false);
  useEffect(() => { setEdit(null); setErrors({}); setPhoto(null); }, [id]);
  const g = id ? byId.get(id) : undefined;
  if (!g) return null;
  const mine = looks.filter((l) => l.pieces.some((p) => p.itemId === g.id));
  const patch = (json: object, done?: string) => act("patch", () => api(`items/${g.id}`, { method: "PATCH", json }), done);
  const wornToday = g.lastWorn === today;
  const perWear = g.price && g.wears ? money(Math.round(g.price / g.wears), profile.currency) : null;

  async function save() {
    setErrors({});
    await act("save", async () => {
      try { await api(`items/${g!.id}`, { method: "PATCH", json: { ...toPayload(edit!, profile.currency), ...(photo ? { imageId: photo.imageId, originalImageId: photo.originalImageId } : {}) } }); }
      catch (e) { if (e instanceof ApiError) setErrors(e.fields); throw e; }
      setEdit(null); setPhoto(null);
    }, "Saved");
  }
  async function swapPhoto([file]: File[]) {
    setWorking(true);
    try {
      const p = await preparePhoto(file, services.removeBg);
      const originalImageId = await send(p.original);
      const imageId = p.cut.method === "none" ? originalImageId : await send(p.cut.blob, true);
      setPhoto({ imageId, originalImageId, url: `/api/images/${imageId}` });
    } catch (e) { toast(messageOf(e), { bad: true }); }
    setWorking(false);
  }
  const remove = async () => {
    const used = mine.length ? ` It will also come out of ${mine.length} outfit${mine.length > 1 ? "s" : ""}.` : "";
    if (await confirm({ title: "Delete this piece?", body: `${g.name} and its photo and wear history will be deleted.${used} To keep the history, archive it instead.`, yes: "Delete piece", danger: true })) { onClose(); await act("delete", () => api(`items/${g.id}`, { method: "DELETE" }), "Deleted"); }
  };

  if (edit) return (
    <Dialog open onClose={() => setEdit(null)} title="Edit piece" side footer={<><Button look="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} disabled={working} onClick={save}>Save changes</Button></>}>
      <div className="mb-6 grid grid-cols-[7.5rem_1fr] gap-4"><span className="relative grid aspect-4/5 place-items-center rounded-md bg-tile">{working ? <span className="skeleton absolute inset-0 rounded-md" role="status" aria-label="Preparing photo" /> : <Pic key={photo?.url ?? g.image} src={photo?.url ?? g.image} alt={g.name} className="absolute inset-0 size-full object-contain p-3" />}</span><PhotoDrop compact onFiles={swapPhoto} /></div>
      <GarmentForm v={edit} set={(p) => setEdit((x) => ({ ...x!, ...p }))} errors={errors} />
    </Dialog>
  );
  const facts: [string, React.ReactNode][] = [
    ["Type", g.subtype], ["Colour", <span key="c" className="inline-flex items-center gap-2"><Swatch hex={g.colorHex} />{g.colorName}{g.accents.map((a) => <Swatch key={a} hex={a} />)}</span>], ["Material", g.material || "Not set"], ["Size", g.size || "Not set"], ["Fit", g.fit], ["Pattern", g.pattern],
    ["Dress level", FORMALITY[g.formality]], ["Warmth", WARMTH[g.warmth]], ["Seasons", g.seasons.length === 4 ? "All year" : g.seasons.join(", ") || "Not set"], ["Bought", g.purchasedOn ? fmt(g.purchasedOn, { day: "numeric", month: "short", year: "numeric" }) : "Not set"],
  ];
  return (
    <Dialog open onClose={onClose} title={g.name} side footer={<><IconButton label="Delete" onClick={remove}><Trash2 className="size-[18px]" /></IconButton><span className="flex-1" /><Button look="line" onClick={() => setEdit(fromGarment(g, profile.currency))}><Pencil className="size-4" aria-hidden />Edit</Button><LinkButton href={`/stylist?q=${encodeURIComponent(`Style my ${g.name.toLowerCase()} three ways`)}`}>Style this</LinkButton></>}>
      <div className="relative -mx-5 -mt-5 aspect-square bg-tile"><Pic src={g.image} alt={g.name} eager className="absolute inset-0 size-full object-contain p-[9%]" /><IconButton label={g.favourite ? "Remove from favourites" : "Add to favourites"} active={g.favourite} onClick={() => patch({ favourite: !g.favourite })} className="absolute! top-3 right-3"><Heart className="size-5" fill={g.favourite ? "currentColor" : "none"} strokeWidth={1.7} /></IconButton></div>
      <p className="mt-5 text-soft">{g.brand || g.category}</p>
      <dl className="mt-4 grid grid-cols-3 divide-x divide-line border-y border-line py-3.5 text-center">
        {[["Wears", g.wears], ["Cost per wear", perWear ?? "–"], ["Last worn", g.lastWorn ? ago(g.lastWorn, today) : g.wears ? "before" : "never"]].map(([k, v]) => <div key={k as string} className="flex flex-col-reverse px-1"><dt className="text-[12px] text-faint">{k}</dt><dd className="text-[17px] font-medium tabular-nums">{v}</dd></div>)}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" look={wornToday ? "solid" : "line"} busy={busy === "wear"} onClick={() => act("wear", () => api(`items/${g.id}/wear`, { json: { day: today, on: !wornToday } }), wornToday ? "Removed from today" : "Logged as worn today")}><Check className="size-4" aria-hidden />{wornToday ? "Worn today" : "Wore it today"}</Button>
        <Button size="sm" look={g.status === "laundry" ? "solid" : "line"} onClick={() => patch({ status: g.status === "laundry" ? "available" : "laundry" }, g.status === "laundry" ? "Back on the rail" : "In the wash. The stylist will skip it.")}><WashingMachine className="size-4" aria-hidden />{g.status === "laundry" ? "In the wash" : "To the wash"}</Button>
        <Button size="sm" look={g.status === "archived" ? "solid" : "line"} onClick={() => patch({ status: g.status === "archived" ? "available" : "archived" }, g.status === "archived" ? "Back on the rail" : "Archived. Find it again under Filter.")}><Archive className="size-4" aria-hidden />{g.status === "archived" ? "Archived" : "Archive"}</Button>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line py-2.5 text-[14px]"><dt className="text-faint">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
      {g.notes && <p className="mt-5 text-[14px] whitespace-pre-line">{g.notes}</p>}
      <h3 className="mt-8 mb-3 font-semibold">Outfits with this</h3>
      {mine.length ? <div className="grid grid-cols-3 gap-3">{mine.slice(0, 6).map((l) => <Link key={l.id} href={`/studio/${l.id}`} className="group"><Flatlay pieces={l.pieces} background={l.background} /><span className="mt-1.5 block truncate text-[13px] group-hover:underline">{l.name}</span></Link>)}</div> : <p className="flex items-center gap-3 text-[14px] text-soft"><Shirt className="size-5 text-faint" strokeWidth={1.4} aria-hidden />Not in any saved outfit yet.</p>}
    </Dialog>
  );
}
