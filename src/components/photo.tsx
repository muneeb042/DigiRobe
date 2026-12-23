"use client";
import clsx from "clsx";
import { Camera, ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { cutOut, loadPhoto, toBlob, type Cutout } from "@/lib/cutout";
import { Button } from "./ui";

export const send = async (blob: Blob, trim = false) => { const f = new FormData(); f.append("file", blob, "photo"); return (await api<{ id: string }>(`images${trim ? "?trim=1" : ""}`, { form: f })).id; };

export type Prepared = { original: Blob; cut: Cutout };
/** Shrinks a photo, removes its background, and hands back both versions. */
export async function preparePhoto(file: File, service: boolean): Promise<Prepared> {
  if (file.size > 40 * 1024 * 1024) throw new Error("That photo is over 40 MB. Please choose a smaller one.");
  const canvas = await loadPhoto(file);
  const original = await toBlob(canvas, "image/jpeg", 0.88);
  if (service) {
    const f = new FormData();
    f.append("file", original, "photo.jpg");
    const r = await fetch("/api/images/cutout", { method: "POST", body: f }).catch(() => null);
    if (r?.status === 200) return { original, cut: { blob: await r.blob(), method: "service" } };
  }
  return { original, cut: await cutOut(canvas) };
}

export function PhotoDrop({ onFiles, multiple, compact }: { onFiles: (f: File[]) => void; multiple?: boolean; compact?: boolean }) {
  const pick = useRef<HTMLInputElement>(null), shoot = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (l: FileList | null) => { const f = [...(l ?? [])].filter((x) => x.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|avif)$/i.test(x.name)); if (f.length) onFiles(multiple ? f : f.slice(0, 1)); };
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
      className={clsx("stitch-box flex flex-col items-center justify-center rounded-lg text-center transition-colors", compact ? "gap-3 px-4 py-7" : "gap-4 px-6 py-14 md:py-20", over ? "bg-chalk-soft" : "bg-paper/40")}>
      <ImagePlus className={compact ? "size-6 text-soft" : "size-9 text-soft"} strokeWidth={1.3} aria-hidden />
      <p className={compact ? "text-[14px] text-soft" : "text-soft"}><span className="hidden md:inline">Drop {multiple ? "photos" : "a photo"} here, or </span><span className="md:hidden">{multiple ? "Add photos of your clothes" : "Add a photo"}</span><span className="hidden md:inline">choose from your device</span></p>
      <div className="flex flex-wrap justify-center gap-2"><Button size={compact ? "sm" : "md"} look={compact ? "line" : "solid"} onClick={() => pick.current?.click()}>Choose {multiple ? "photos" : "photo"}</Button><Button size={compact ? "sm" : "md"} look="line" className="md:hidden" onClick={() => shoot.current?.click()}><Camera className="size-4" aria-hidden />Take one</Button></div>
      <input ref={pick} type="file" accept="image/*" multiple={multiple} hidden aria-label="Choose photos" data-testid="photo-input" onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      <input ref={shoot} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
