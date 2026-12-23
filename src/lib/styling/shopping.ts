import { isNeutral, labDistance, pairHarmony } from "../color";
import { slotOf } from "../domain";
import type { Piece } from "../types";
import { isJarring, suggest, type StyleContext, type Suggestion } from "./engine";

export type Verdict = {
  verdict: "Worth it" | "Think it over" | "Skip it";
  score: number;
  /** Complete top, bottom and shoe combinations this piece would open up. */
  newOutfits: number;
  duplicates: { id: string; name: string; close: boolean }[];
  combos: Suggestion[];
  fillsGap: string | null;
  costPerWear: { wears: number; amount: number } | null;
  reasons: { good: boolean; text: string }[];
};
const goes = (a: Piece, b: Piece) => Math.abs(a.formality - b.formality) <= 1 && pairHarmony({ hex: a.colorHex, name: a.colorName }, { hex: b.colorHex, name: b.colorName }).score >= 0.7 && !isJarring([a, b]);

export function countOutfits(c: Piece, closet: Piece[]) {
  const of = (s: string) => closet.filter((p) => slotOf(p.subtype) === s && p.id !== c.id && goes(c, p));
  const slot = slotOf(c.subtype), tops = of("top"), bottoms = of("bottom"), shoes = of("shoes");
  const pairs = (xs: Piece[], ys: Piece[]) => xs.reduce((n, x) => n + ys.filter((y) => goes(x, y)).length, 0);
  if (slot === "top") return pairs(bottoms, shoes);
  if (slot === "bottom") return pairs(tops, shoes);
  if (slot === "shoes") return pairs(tops, bottoms) + of("onepiece").length;
  if (slot === "onepiece") return shoes.length;
  return tops.reduce((n, x) => n + bottoms.filter((b) => goes(x, b)).reduce((m, b) => m + shoes.filter((s) => goes(x, s) && goes(b, s)).length, 0), 0);
}
const plain = (p: string) => (p === "Textured" ? "Solid" : p);
export const isDuplicate = (a: Piece, b: Piece) => a.subtype === b.subtype && plain(a.pattern) === plain(b.pattern) && labDistance(a.colorHex, b.colorHex) < 14;

export function evaluate(c: Piece, closet: Piece[], ctx: StyleContext, price: number | null): Verdict {
  const same = closet.filter((p) => p.subtype === c.subtype);
  const duplicates = same.map((p) => ({ id: p.id, name: p.name, close: isDuplicate(p, c), d: labDistance(p.colorHex, c.colorHex) })).filter((p) => p.close || p.d < 24).sort((a, b) => a.d - b.d).slice(0, 4).map(({ d: _d, ...x }) => x);
  const close = duplicates.filter((d) => d.close).length;
  const peers = closet.filter((p) => slotOf(p.subtype) === slotOf(c.subtype)).map((p) => countOutfits(p, closet));
  const typical = peers.length ? peers.reduce((a, b) => a + b, 0) / peers.length : 0;
  const gap = findGaps(closet).find((g) => g.subtypes.includes(c.subtype) && (!g.colors || g.colors.includes(c.colorName)));
  const combos = suggest([...closet, c], { count: 4, occasion: "Everyday", formality: c.formality, season: c.seasons[0] ?? "Autumn", include: [c.id] }, ctx);
  // The count is strict about dress level, so it can miss a mix the stylist would still suggest.
  const newOutfits = Math.max(countOutfits(c, closet), combos.length);
  const reasons: Verdict["reasons"] = [];
  let score = 50;
  if (newOutfits >= Math.max(8, typical * 0.9)) { score += 18; reasons.push({ good: true, text: `Opens up ${newOutfits} new outfits with what you own.` }); }
  else if (newOutfits >= 3) { score += 4; reasons.push({ good: true, text: `Works in ${newOutfits} outfits, fewer than your other pieces of this kind.` }); }
  else { score -= 22; reasons.push({ good: false, text: newOutfits ? `Only works in ${newOutfits} outfit${newOutfits > 1 ? "s" : ""} with what you own.` : "Nothing in your closet pairs with it easily yet." }); }
  if (close) { score -= 38; reasons.push({ good: false, text: `Very close to ${duplicates.filter((d) => d.close).map((d) => `your ${d.name.charAt(0).toLowerCase() + d.name.slice(1)}`).join(" and ")}.` }); }
  else if (same.length >= 4) { score -= 12; reasons.push({ good: false, text: `You already own ${same.length} pieces of this kind.` }); }
  if (gap) { score += 26; reasons.push({ good: true, text: `Fills a gap: ${gap.title.charAt(0).toLowerCase() + gap.title.slice(1)}.` }); }
  if (ctx.lovedColors.includes(c.colorName)) { score += 8; reasons.push({ good: true, text: `${c.colorName} is one of your colours.` }); }
  if (ctx.avoidedColors.includes(c.colorName)) { score -= 25; reasons.push({ good: false, text: `You said you avoid ${c.colorName.toLowerCase()}.` }); }
  const pool = same.length ? same : closet.filter((p) => slotOf(p.subtype) === slotOf(c.subtype));
  const usual = pool.length ? pool.reduce((n, p) => n + p.wears, 0) / pool.length : 0;
  const wears = Math.round(usual);
  score = Math.max(2, Math.min(98, Math.round(score)));
  return { verdict: score >= 62 ? "Worth it" : score >= 40 ? "Think it over" : "Skip it", score, newOutfits, duplicates, combos, fillsGap: gap?.title ?? null, costPerWear: price && wears >= 3 ? { wears, amount: Math.round(price / wears) } : null, reasons };
}

export type Gap = { key: string; title: string; why: string; subtypes: string[]; colors?: string[]; suggestion: { name: string; subtype: string; color: string } };
/** Looks for ordinary situations the closet cannot dress for. */
export function findGaps(closet: Piece[]): Gap[] {
  if (closet.length < 5) return [];
  const n = (f: (p: Piece) => boolean) => closet.filter(f).length;
  const slot = (s: string) => (p: Piece) => slotOf(p.subtype) === s;
  const gaps: Gap[] = [];
  const add = (when: boolean, g: Gap) => when && gaps.push(g);
  add(!n((p) => p.subtype === "Raincoat" || (p.subtype === "Trench coat" && p.material === "Nylon")), { key: "rain", title: "A layer for proper rain", why: "None of your outerwear is made to get wet.", subtypes: ["Raincoat"], suggestion: { name: "A light waterproof shell", subtype: "Raincoat", color: "Olive" } });
  add(!n((p) => ["Overcoat", "Puffer", "Pheran"].includes(p.subtype)), { key: "winter", title: "A real winter layer", why: "Your warmest jacket stops short of freezing days.", subtypes: ["Overcoat", "Puffer", "Pheran"], suggestion: { name: "A wool overcoat", subtype: "Overcoat", color: "Charcoal" } });
  add(!n((p) => slot("shoes")(p) && p.formality >= 4), { key: "smart-shoes", title: "Smart shoes", why: "Your formal clothes have no shoes at their level.", subtypes: ["Loafers", "Dress shoes", "Heels", "Flats"], suggestion: { name: "Plain leather loafers", subtype: "Loafers", color: "Black" } });
  add(!n((p) => slot("shoes")(p) && p.formality <= 2), { key: "easy-shoes", title: "Everyday shoes", why: "You have nothing low-key to walk in.", subtypes: ["Sneakers"], suggestion: { name: "White leather sneakers", subtype: "Sneakers", color: "White" } });
  add(!n((p) => ["Shirt", "Blouse", "Casual shirt"].includes(p.subtype) && ["White", "Light blue", "Cream"].includes(p.colorName)), { key: "light-shirt", title: "A light shirt", why: "A white or pale blue shirt would link your smarter pieces.", subtypes: ["Shirt", "Blouse", "Casual shirt"], colors: ["White", "Light blue", "Cream"], suggestion: { name: "A white cotton shirt", subtype: "Shirt", color: "White" } });
  add(!n((p) => p.subtype === "Trousers" || (p.subtype === "Skirt" && p.formality >= 4)), { key: "trousers", title: "Tailored trousers", why: "Jeans and chinos cover casual days, not formal ones.", subtypes: ["Trousers"], suggestion: { name: "Charcoal wool trousers", subtype: "Trousers", color: "Charcoal" } });
  add(!n((p) => ["Blazer", "Nehru jacket", "Suit"].includes(p.subtype)), { key: "jacket", title: "A structured jacket", why: "One jacket would take several outfits up a level.", subtypes: ["Blazer", "Nehru jacket"], suggestion: { name: "A navy blazer", subtype: "Blazer", color: "Navy" } });
  add(!n((p) => ["Sweater", "Turtleneck", "Cardigan"].includes(p.subtype)), { key: "knit", title: "A mid layer", why: "You have nothing to wear between a shirt and a coat.", subtypes: ["Sweater", "Turtleneck", "Cardigan"], suggestion: { name: "A grey crew sweater", subtype: "Sweater", color: "Grey" } });
  add(n((p) => slot("top")(p) && p.warmth === 0 && p.seasons.includes("Summer")) < 2, { key: "summer", title: "Tops for hot days", why: "Fewer than two of your tops suit real heat.", subtypes: ["T-shirt", "Polo shirt", "Blouse", "Tank top"], suggestion: { name: "A linen or cotton tee", subtype: "T-shirt", color: "White" } });
  const tops = n(slot("top")), bottoms = n(slot("bottom")) + n(slot("onepiece"));
  add(tops >= 6 && tops > bottoms * 3, { key: "bottoms", title: "More bottoms for your tops", why: `You have ${tops} tops for ${bottoms} bottoms.`, subtypes: ["Jeans", "Chinos", "Trousers", "Skirt"], suggestion: { name: "Neutral trousers", subtype: "Trousers", color: "Grey" } });
  const color = n((p) => !isNeutral(p.colorName));
  add(closet.length >= 15 && color / closet.length < 0.08, { key: "colour", title: "A touch of colour", why: "Over nine in ten pieces are neutral, so outfits can look alike.", subtypes: ["Sweater", "Scarf", "Casual shirt"], suggestion: { name: "A scarf or knit in a colour you like", subtype: "Scarf", color: "Burgundy" } });
  return gaps;
}
export function findDuplicates(closet: Piece[]) {
  const groups: Piece[][] = [];
  const seen = new Set<string>();
  for (const a of closet) {
    if (seen.has(a.id)) continue;
    const g = closet.filter((b) => b.id === a.id || isDuplicate(a, b));
    if (g.length > 1) { g.forEach((p) => seen.add(p.id)); groups.push(g); }
  }
  return groups;
}
