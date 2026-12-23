import type { Piece } from "../types";

/** What someone's reactions add up to. Every number is in -1..1 and starts at 0. */
export type Taste = {
  colors: Record<string, number>;
  subtypes: Record<string, number>;
  patterns: Record<string, number>;
  pairs: Record<string, number>;
  items: Record<string, number>;
  /** Average formality of what they liked, if there is enough to go on. */
  formality: number | null;
  signals: number;
  /** Exact combinations they turned down. */
  rejected: Set<string>;
};
export type Signal = { itemIds: string[]; weight: number; reason?: string };

export const signature = (ids: string[]) => [...ids].sort().join("+");
export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/**
 * Learns from likes, dislikes, favourites and wears. Each feature keeps a running
 * sum that is divided by its count plus a constant, so one reaction nudges and
 * repeated ones persuade. A dislike with a reason only counts against that reason.
 */
export function learnTaste(signals: Signal[], pieces: Map<string, Piece>): Taste {
  const sum: Record<"colors" | "subtypes" | "patterns" | "pairs" | "items", Map<string, [number, number]>> = { colors: new Map(), subtypes: new Map(), patterns: new Map(), pairs: new Map(), items: new Map() };
  const add = (m: Map<string, [number, number]>, k: string, v: number) => { const c = m.get(k) ?? [0, 0]; m.set(k, [c[0] + v, c[1] + Math.abs(v)]); };
  const rejected = new Set<string>();
  let fSum = 0, fN = 0;
  for (const s of signals) {
    const worn = s.itemIds.map((i) => pieces.get(i)).filter((p): p is Piece => !!p);
    if (!worn.length) continue;
    if (s.weight < 0) rejected.add(signature(s.itemIds));
    const only = s.weight < 0 ? s.reason : undefined;
    for (const p of worn) {
      if (!only || only === "colours") add(sum.colors, p.colorName, s.weight);
      if (!only || only === "shapes") { add(sum.subtypes, p.subtype, s.weight); add(sum.patterns, p.pattern, s.weight * 0.6); }
      if (!only) add(sum.items, p.id, s.weight);
    }
    if (!only || only === "colours")
      for (let i = 0; i < worn.length; i++) for (let j = i + 1; j < worn.length; j++) add(sum.pairs, pairKey(worn[i].id, worn[j].id), s.weight);
    const mean = worn.reduce((n, p) => n + p.formality, 0) / worn.length;
    if (s.weight > 0) { fSum += mean * s.weight; fN += s.weight; }
  }
  const squash = (m: Map<string, [number, number]>, k: number) => Object.fromEntries([...m].map(([key, [v, n]]) => [key, v / (n + k)]));
  return {
    colors: squash(sum.colors, 4), subtypes: squash(sum.subtypes, 4), patterns: squash(sum.patterns, 5), pairs: squash(sum.pairs, 1.5), items: squash(sum.items, 3),
    formality: fN >= 3 ? fSum / fN : null, signals: signals.length, rejected,
  };
}
export const emptyTaste = (): Taste => learnTaste([], new Map());
