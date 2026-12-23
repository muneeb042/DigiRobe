"use client";
import clsx from "clsx";
import { ArrowLeft, Check, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import type { ColorFamily } from "@/lib/color";
import { hintFromName } from "@/lib/cutout";
import { SUBTYPES, SUBTYPE_NAMES } from "@/lib/domain";
import type { Tags } from "@/server/tagging";
import { useData } from "./data";
import { blankGarment, GarmentForm, toPayload, type GarmentValues } from "./garment-form";
import { PhotoDrop, preparePhoto, send } from "./photo";
import { Button, IconButton, LinkButton, PageHead, Toggle, useUi } from "./ui";

type Draft = {
  id: string; step: "cutting" | "uploading" | "tagging" | "ready" | "saving" | "saved" | "failed"; error?: string; file?: File; preview?: string; cutUrl?: string; method?: string;
  imageId?: string; originalImageId?: string; useCut: boolean; tags?: Tags; v: GarmentValues; errors: Record<string, string>;
};
const STEP: Record<string, string> = { cutting: "Removing the background", uploading: "Storing the photo", tagging: "Reading the details", saving: "Saving" };
const METHOD: Record<string, string> = { service: "Background removed by remove.bg.", model: "Background removed on this device.", backdrop: "Background removed on this device.", already: "This photo already had a clear background.", none: "No clear outline was found, so the whole photo is kept. A plain surface helps." };

export function AddPieces() {
  const { profile, services, refresh } = useData();
  const { toast } = useUi();
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());
  const set = useCallback((id: string, p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => setDrafts((l) => l.map((d) => (d.id === id ? { ...d, ...(typeof p === "function" ? p(d) : p) } : d))), []);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);
  const url = (b: Blob) => { const u = URL.createObjectURL(b); urls.current.push(u); return u; };

  async function run(id: string, file: File) {
    try {
      set(id, { step: "cutting", error: undefined });
      const p = await preparePhoto(file, services.removeBg);
      const has = p.cut.method !== "none";
      set(id, { step: "uploading", cutUrl: url(p.cut.blob), preview: url(p.original), method: p.cut.method, useCut: has });
      const [originalImageId, cutId] = await Promise.all([send(p.original), has ? send(p.cut.blob, true) : null]);
      const imageId = cutId ?? originalImageId;
      set(id, { step: "tagging", imageId, originalImageId });
      const tags = await api<Tags>(`images/${imageId}/tags`, { method: "POST" }).catch((e): Tags => ({ by: "colour", colorName: "Grey", colorHex: "#94979c", accents: [], note: messageOf(e) }));
      set(id, (d) => {
        const subtype = tags.subtype ?? (d.v.subtype || hintFromName(file.name, SUBTYPE_NAMES) || "");
        const s = SUBTYPES[subtype];
        return { step: "ready", tags, v: { ...d.v, subtype, name: d.v.name || tags.name || "", colorName: tags.colorName as ColorFamily, colorHex: tags.colorHex, accents: tags.accents, pattern: tags.pattern ?? d.v.pattern, material: tags.material ?? d.v.material, fit: tags.fit ?? d.v.fit, brand: d.v.brand || tags.brand || "", formality: tags.formality ?? s?.formality ?? d.v.formality, warmth: tags.warmth ?? s?.warmth ?? d.v.warmth, seasons: tags.seasons ?? d.v.seasons } };
      });
    } catch (e) { set(id, { step: "failed", error: messageOf(e) }); }
  }
  const add = (files: File[]) => {
    const room = files.slice(0, 30);
    if (files.length > 30) toast("Adding the first 30. Add the rest after these.");
    const made = room.map((file): Draft => ({ id: crypto.randomUUID(), step: "cutting", file, preview: url(file), useCut: true, v: blankGarment(), errors: {} }));
    setDrafts((l) => [...l, ...made]);
    setCurrent((c) => c ?? made[0].id);
    // One at a time, so a phone does not run out of memory.
    made.forEach((d) => { queue.current = queue.current.then(() => run(d.id, d.file!)); });
  };
  const addBlank = () => { const d: Draft = { id: crypto.randomUUID(), step: "ready", useCut: false, v: blankGarment(), errors: {} }; setDrafts((l) => [...l, d]); setCurrent(d.id); };

  async function save(d: Draft): Promise<boolean> {
    if (!d.v.subtype) { set(d.id, { errors: { subtype: "Choose what kind of piece this is" } }); setCurrent(d.id); return false; }
    set(d.id, { step: "saving", errors: {} });
    try {
      await api("items", { json: { ...toPayload(d.v, profile.currency), imageId: d.useCut ? d.imageId : d.originalImageId, originalImageId: d.originalImageId, taggedBy: d.tags?.by ?? "you" } });
      set(d.id, { step: "saved" });
      return true;
    } catch (e) { set(d.id, { step: "ready", errors: e instanceof ApiError ? e.fields : {} }); toast(messageOf(e), { bad: true }); return false; }
  }
  async function saveOne(d: Draft) {
    if (!(await save(d))) return;
    refresh();
    const next = drafts.find((x) => x.id !== d.id && x.step !== "saved");
    if (next) setCurrent(next.id); else { toast("Added to your closet"); router.push("/closet"); }
  }
  async function saveAll() {
    let ok = 0;
    const list = drafts.filter((d) => d.step === "ready");
    for (const d of list) if (await save(d)) ok++;
    refresh();
    if (ok === list.length && !drafts.some((d) => ["cutting", "uploading", "tagging", "failed"].includes(d.step))) { toast(`${ok} piece${ok === 1 ? "" : "s"} added to your closet`); router.push("/closet"); }
    else if (ok < list.length) toast("Some pieces still need a type.", { bad: true });
  }
  const d = drafts.find((x) => x.id === current) ?? null;
  const left = drafts.filter((x) => x.step !== "saved"), ready = drafts.filter((x) => x.step === "ready");

  return (
    <>
      <Link href="/closet" className="mb-5 inline-flex items-center gap-2 text-[14px] text-soft hover:text-ink"><ArrowLeft className="size-4" aria-hidden />My closet</Link>
      <PageHead title="Add pieces" sub={drafts.length ? undefined : services.claude ? "Claude fills in the details from each photo. You check them and save." : "The background comes off and the colour is read for you. Pick the type, and the rest is optional."}>{left.length > 1 && <Button onClick={saveAll} disabled={!ready.length}>Save all {left.length}</Button>}</PageHead>
      {!drafts.length ? <><PhotoDrop multiple onFiles={add} /><p className="mt-6 text-center text-[14px] text-soft">No photo to hand? <button type="button" onClick={addBlank} className="font-medium text-ink underline underline-offset-4">Add a piece without one</button></p></> : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:gap-14">
          <div className="lg:sticky lg:top-8 lg:self-start">
            {d && <>
              <div className="relative aspect-square overflow-hidden rounded-md bg-tile">
                {(d.useCut ? d.cutUrl ?? d.preview : d.preview) ? <img key={d.useCut ? "c" : "o"} src={d.useCut ? d.cutUrl ?? d.preview : d.preview} alt="Preview of this piece" className={clsx("absolute inset-0 size-full object-contain", d.useCut && d.cutUrl ? "animate-[fade_.5s] p-[6%]" : "")} /> : <span className="absolute inset-0 grid place-items-center text-faint">No photo</span>}
                {STEP[d.step] && <div role="status" className="absolute inset-x-0 bottom-0 bg-paper/90 px-4 py-3 text-[14px]"><span className="stitch block animate-[sew_.7s_linear_infinite] pb-2">{STEP[d.step]}</span></div>}
              </div>
              {d.method && d.originalImageId && d.method !== "none" && d.method !== "already" && <label className="mt-3 flex items-center justify-between gap-4 text-[14px]">Remove background<Toggle label="Remove background" on={d.useCut} onChange={(v) => set(d.id, { useCut: v })} /></label>}
              {d.method && <p className="mt-2 text-[13px] text-faint">{METHOD[d.method]}</p>}
            </>}
            <div className="no-bar mt-4 flex gap-2 overflow-x-auto pb-1">
              {drafts.map((x, i) => <button key={x.id} type="button" onClick={() => setCurrent(x.id)} aria-label={`Piece ${i + 1}${x.step === "saved" ? ", saved" : x.step === "failed" ? ", failed" : ""}`} aria-current={x.id === current} className={clsx("relative size-16 shrink-0 overflow-hidden rounded-md border-[1.5px] bg-tile", x.id === current ? "border-chalk" : "border-transparent")}>{(x.cutUrl ?? x.preview) && <img src={x.cutUrl ?? x.preview} alt="" className="size-full object-contain p-1" />}{x.step === "saved" && <span className="absolute inset-0 grid place-items-center bg-ink/55 text-white"><Check className="size-5" /></span>}{x.step === "failed" && <span className="absolute inset-0 grid place-items-center bg-bad/70 text-white"><X className="size-5" /></span>}{STEP[x.step] && <span className="skeleton absolute inset-0 opacity-60" />}</button>)}
              <label className="stitch-box grid size-16 shrink-0 place-items-center rounded-md text-soft hover:text-ink"><Plus className="size-5" aria-hidden /><span className="sr-only">Add more photos</span><input type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) add([...e.target.files]); e.target.value = ""; }} /></label>
            </div>
          </div>
          <div>
            {d?.step === "failed" ? <div className="rounded-md bg-bad-soft p-5"><p className="font-medium text-bad">This photo did not work</p><p className="mt-1 text-[14px]">{d.error}</p><div className="mt-4 flex gap-2"><Button size="sm" onClick={() => void run(d.id, d.file!)}>Try again</Button><Button size="sm" look="quiet" onClick={() => { setDrafts((l) => l.filter((x) => x.id !== d.id)); setCurrent(drafts.find((x) => x.id !== d.id)?.id ?? null); }}>Remove</Button></div></div>
              : d?.step === "saved" ? <div className="rounded-md bg-tile p-6"><p className="font-medium">Saved to your closet</p><p className="mt-1 text-soft">Pick another photo below, or go and see it on the rail.</p><LinkButton href="/closet" className="mt-4">Open my closet</LinkButton></div>
              : d && <>
                {d.tags && <p className={clsx("mb-5 rounded-md px-4 py-3 text-[14px]", d.tags.note ? "bg-warn-soft text-warn" : "bg-tile text-soft")}>{d.tags.note ?? (d.tags.by === "claude" ? "Claude filled this in from the photo. Change anything that is off." : "The colour was read from the photo. Choose the type and add what you like.")}</p>}
                <GarmentForm v={d.v} set={(p) => set(d.id, (x) => ({ v: { ...x.v, ...p }, errors: {} }))} errors={d.errors} />
                <div className="mt-7 flex flex-wrap gap-2"><Button size="lg" busy={d.step === "saving"} disabled={!["ready", "saving"].includes(d.step)} onClick={() => saveOne(d)}>{left.length > 1 ? "Save and next" : "Save to closet"}</Button><IconButton label="Discard this piece" className="size-13!" onClick={() => { const rest = drafts.filter((x) => x.id !== d.id); setDrafts(rest); setCurrent(rest.find((x) => x.step !== "saved")?.id ?? null); }}><X className="size-5" /></IconButton></div>
              </>}
          </div>
        </div>
      )}
    </>
  );
}
