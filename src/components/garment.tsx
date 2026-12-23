"use client";
/* eslint-disable @next/next/no-img-element */
import clsx from "clsx";
import { Heart, Shirt } from "lucide-react";
import { useState } from "react";
import { autoLayout } from "@/lib/layout";
import type { Garment, Placed } from "@/lib/types";
import { useData } from "./data";

/** A garment picture that fades in, and shows a quiet stand-in if the file is missing. */
export function Pic({ src, alt, className, eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const [state, set] = useState<"wait" | "ok" | "bad">("wait");
  if (state === "bad") return <span role="img" aria-label={alt} className={clsx("grid place-items-center text-ink/25", className)}><Shirt className="size-8" strokeWidth={1.2} /></span>;
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} ref={(el) => { if (el?.complete && el.naturalWidth && state === "wait") set("ok"); }} onLoad={() => set("ok")} onError={() => set("bad")} className={clsx("transition-opacity duration-300", state === "wait" && "opacity-0", className)} />;
}

export const GROUNDS: Record<string, { label: string; css: string }> = {
  wall: { label: "Gallery", css: "#f4f6f6" }, white: { label: "White", css: "#ffffff" }, sand: { label: "Sand", css: "#e9e1d3" }, blush: { label: "Blush", css: "#efdcd9" }, sage: { label: "Sage", css: "#d9e0d3" },
  sky: { label: "Sky", css: "#d7e2ec" }, slate: { label: "Slate", css: "#8b939d" }, ink: { label: "Ink", css: "#23262e" }, grid: { label: "Cutting mat", css: "linear-gradient(#cfd8da 1px, transparent 1px) 0 0/8.33% 6.66%, linear-gradient(90deg, #cfd8da 1px, transparent 1px) 0 0/8.33% 6.66%, #e7eded" },
};
/** A saved outfit drawn from its layout. Pieces that no longer exist are left out. */
export function Flatlay({ pieces, background = "wall", className, label }: { pieces: Placed[]; background?: string; className?: string; label?: string }) {
  const { byId } = useData();
  const shown = pieces.filter((p) => byId.has(p.itemId));
  return (
    <div role="img" aria-label={label ?? shown.map((p) => byId.get(p.itemId)!.name).join(", ")} className={clsx("relative aspect-4/5 overflow-hidden rounded-md", className)} style={{ background: GROUNDS[background]?.css ?? GROUNDS.wall.css }}>
      {shown.map((p) => <span key={p.itemId} className="absolute block" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, zIndex: p.z, transform: `translate(-50%,-50%) rotate(${p.rotation}deg)` }}><Pic src={byId.get(p.itemId)!.image} alt="" className="w-full drop-shadow-[0_6px_8px_rgb(20_22_27/.16)]" /></span>)}
      {!shown.length && <span className="absolute inset-0 grid place-items-center text-[13px] text-faint">Pieces no longer in your closet</span>}
    </div>
  );
}
/** The same drawing for a list of item ids that has no saved layout yet. */
export function AutoFlatlay({ itemIds, ...p }: { itemIds: string[]; background?: string; className?: string; label?: string }) {
  const { byId } = useData();
  return <Flatlay pieces={autoLayout(itemIds.map((i) => byId.get(i)).filter((g): g is Garment => !!g))} {...p} />;
}

export function GarmentTile({ item, onOpen, onFav, note, eager }: { item: Garment; onOpen: () => void; onFav?: () => void; note?: string; eager?: boolean }) {
  return (
    <article className="group relative">
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Open ${item.name}`}>
        <span className={clsx("relative block aspect-4/5 overflow-hidden rounded-md bg-tile transition-colors duration-300 group-hover:bg-paper", item.status !== "available" && "opacity-70")}>
          <Pic src={item.image} alt={item.name} eager={eager} className="absolute inset-0 size-full object-contain p-[11%] transition-transform duration-500 ease-out group-hover:scale-[1.045]" />
          {item.status !== "available" && <span className="absolute bottom-2.5 left-2.5 rounded-sm bg-ink px-2 py-0.5 text-[12px] text-paper">{item.status === "laundry" ? "In the wash" : "Archived"}</span>}
        </span>
        <span className="mt-2.5 block truncate text-[14px] font-medium">{item.name}</span>
        <span className="block truncate text-[13px] text-faint">{note ?? (item.brand || item.subtype)}</span>
      </button>
      {onFav && <button type="button" onClick={onFav} aria-label={item.favourite ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`} aria-pressed={item.favourite} className={clsx("absolute top-1.5 right-1.5 grid size-10 place-items-center rounded-full transition", item.favourite ? "text-chalk" : "text-ink/45 hover:text-ink md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100")}><Heart className="size-[18px]" fill={item.favourite ? "currentColor" : "none"} strokeWidth={1.7} /></button>}
    </article>
  );
}
export function Thumb({ item, className }: { item: Garment; className?: string }) {
  return <span className={clsx("relative block aspect-square shrink-0 overflow-hidden rounded-md bg-tile", className)}><Pic src={item.image} alt={item.name} className="absolute inset-0 size-full object-contain p-[10%]" /></span>;
}
