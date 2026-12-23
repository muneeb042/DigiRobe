import { slotOf, type Slot } from "./domain";
import type { Placed } from "./types";

/** Lays an outfit out like a flat-lay photo on a 4:5 canvas. Positions are centres. */
type Spot = [x: number, y: number, w: number, rotation?: number];
const BASE: Record<string, Partial<Record<Slot, Spot>>> = {
  onepiece: { onepiece: [0.37, 0.38, 0.46], outer: [0.72, 0.3, 0.42], mid: [0.72, 0.3, 0.4], bottom: [0.77, 0.6, 0.2], shoes: [0.31, 0.86, 0.3], bag: [0.78, 0.76, 0.24], watch: [0.9, 0.5, 0.07] },
  two: { top: [0.33, 0.3, 0.52], mid: [0.33, 0.3, 0.52], bottom: [0.71, 0.45, 0.31], shoes: [0.3, 0.77, 0.36], bag: [0.72, 0.85, 0.22], watch: [0.92, 0.72, 0.07] },
  three: { outer: [0.29, 0.29, 0.5], mid: [0.29, 0.29, 0.48], top: [0.72, 0.21, 0.37], bottom: [0.72, 0.62, 0.26], shoes: [0.27, 0.8, 0.34], bag: [0.47, 0.6, 0.17], watch: [0.92, 0.5, 0.06] },
  four: { outer: [0.27, 0.27, 0.47], mid: [0.72, 0.19, 0.36], top: [0.4, 0.61, 0.28], bottom: [0.75, 0.61, 0.24], shoes: [0.24, 0.86, 0.32], bag: [0.12, 0.62, 0.17], watch: [0.93, 0.5, 0.06] },
};
const EXTRAS: Record<string, Spot[]> = {
  onepiece: [[0.63, 0.88, 0.2], [0.88, 0.92, 0.16], [0.12, 0.7, 0.15]],
  two: [[0.55, 0.9, 0.19], [0.1, 0.92, 0.15], [0.55, 0.62, 0.13]],
  three: [[0.52, 0.86, 0.17], [0.5, 0.42, 0.13], [0.9, 0.92, 0.14]],
  four: [[0.5, 0.88, 0.17], [0.9, 0.92, 0.14], [0.54, 0.4, 0.12]],
};
export function autoLayout(pieces: { id: string; subtype: string }[]): Placed[] {
  const slots = pieces.map((p) => slotOf(p.subtype));
  const layers = slots.filter((s) => ["top", "mid", "outer"].includes(s)).length;
  const plan = slots.includes("onepiece") ? "onepiece" : layers >= 3 ? "four" : layers === 2 || slots.includes("outer") ? "three" : "two";
  const used = new Set<Slot>();
  let extra = 0;
  return pieces.map((p, i) => {
    const slot = slots[i];
    const spot = (!used.has(slot) && BASE[plan][slot]) || EXTRAS[plan][extra++ % 3];
    used.add(slot);
    const w = spot[2] * (p.subtype === "Tie" ? 0.45 : ["Backpack", "Nehru jacket"].includes(p.subtype) ? 0.76 : ["Scarf", "Boots"].includes(p.subtype) ? 0.85 : 1);
    return { itemId: p.id, x: spot[0], y: spot[1], w, rotation: spot[3] ?? 0, z: i };
  });
}
/** Where a newly added piece should land on a canvas that already has some. */
export const spotFor = (subtype: string, taken: number): Omit<Placed, "itemId" | "z"> => {
  const s = BASE.two[slotOf(subtype)] ?? EXTRAS.two[taken % 3];
  const j = (taken % 4) * 0.012;
  return { x: s[0] + j, y: s[1] + j, w: s[2], rotation: 0 };
};
