import { labDistance, pairHarmony as measure, type Harmony } from "../color";
import { ago, daysBetween } from "../dates";
import { slotOf, type Slot } from "../domain";
import type { DayWeather, Piece } from "../types";
import { emptyTaste, pairKey, signature, type Taste } from "./taste";

export type StyleRequest = {
  count: number;
  occasion: string;
  /** Target formality 1 to 5. */
  formality: number;
  weather?: DayWeather | null;
  season?: string;
  /** Items that must appear, and items or subtypes that must not. */
  include?: string[];
  exclude?: string[];
  excludeSubtypes?: string[];
  /** Colours and garment types asked for by name. */
  colors?: string[];
  avoidPatterns?: boolean;
  /** Prefer pieces that have not been worn lately. */
  rotate?: boolean;
  /** Combinations already shown, so "more" means more. */
  seen?: string[];
};
export type StyleContext = {
  today: string;
  repeatDays: number;
  lovedColors: string[];
  avoidedColors: string[];
  fits: string[];
  taste: Taste;
  /** Combination signature to the day it was last worn. */
  wornOn: Map<string, string>;
};
export type Suggestion = { itemIds: string[]; score: number; title: string; why: string[] };

export const defaultContext = (today: string): StyleContext => ({ today, repeatDays: 10, lovedColors: [], avoidedColors: [], fits: [], taste: emptyTaste(), wornOn: new Map() });
/** The same colour pairs come up thousands of times in one search. */
const memo = new Map<string, ReturnType<typeof measure>>();
function pairHarmony(a: { hex: string; name: string }, b: { hex: string; name: string }) {
  const k = a.hex + a.name + b.hex + b.name;
  let v = memo.get(k);
  if (!v) { if (memo.size > 50_000) memo.clear(); memo.set(k, (v = measure(a, b))); }
  return v;
}
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const tempOf = (w?: DayWeather | null) => (w ? w.high * 0.65 + w.low * 0.35 : 21);
const seasonTemp: Record<string, DayWeather> = {
  Winter: { high: 9, low: 1, code: 1, rain: 10, source: "estimate" }, Spring: { high: 21, low: 12, code: 1, rain: 20, source: "estimate" },
  Summer: { high: 33, low: 24, code: 1, rain: 10, source: "estimate" }, Autumn: { high: 20, low: 11, code: 1, rain: 15, source: "estimate" },
};

/** Warmth an outfit should add up to at a given temperature. */
export const warmthTarget = (temp: number) => clamp((27 - temp) / 3.4, 0.4, 7.5);
const warmthOf = (ps: Piece[]) => ps.reduce((n, p) => {
  const slot = slotOf(p.subtype);
  return n + p.warmth * (slot === "shoes" || slot === "accessory" ? 0.4 : slot === "bag" || slot === "watch" ? 0 : 1);
}, 0);

/** How well one piece fits the request on its own. */
function pieceScore(p: Piece, r: StyleRequest, c: StyleContext) {
  const temp = tempOf(r.weather);
  let n = 1 - Math.abs(p.formality - r.formality) * 0.3;
  if (r.season && p.seasons.length && p.seasons.length < 4) n += p.seasons.includes(r.season) ? 0.12 : -0.4;
  if (temp > 26 && p.warmth >= 2) n -= 0.6;
  if (temp < 10 && p.warmth === 0 && ["bottom", "onepiece", "shoes"].includes(slotOf(p.subtype))) n -= 0.45;
  if ((r.weather?.rain ?? 0) > 60 && slotOf(p.subtype) === "shoes" && ["Sandals", "Heels"].includes(p.subtype)) n -= 0.4;
  if (c.lovedColors.includes(p.colorName)) n += 0.14;
  if (c.avoidedColors.includes(p.colorName)) n -= 0.45;
  if (c.fits.length && c.fits.includes(p.fit)) n += 0.05;
  // Festive days lean traditional; offices lean western unless a traditional piece was asked for.
  if (["Kurta", "Churidar", "Pheran", "Nehru jacket", "Saree"].includes(p.subtype)) n += ["Festive", "Wedding"].includes(r.occasion) ? 0.35 : ["Work", "Meeting"].includes(r.occasion) && !r.include?.includes(p.id) ? -0.45 : 0;
  if (p.favourite) n += 0.07;
  if (r.colors?.includes(p.colorName)) n += 0.5;
  if (r.avoidPatterns && p.pattern !== "Solid") n -= 0.6;
  n += 0.35 * (c.taste.colors[p.colorName] ?? 0) + 0.3 * (c.taste.subtypes[p.subtype] ?? 0) + 0.2 * (c.taste.patterns[p.pattern] ?? 0) + 0.45 * (c.taste.items[p.id] ?? 0);
  const rest = p.lastWorn ? daysBetween(p.lastWorn, c.today) : 60;
  const wearSoft = ["shoes", "bag", "accessory", "watch"].includes(slotOf(p.subtype)) ? 0.35 : 1;
  if (rest < c.repeatDays) n -= 0.28 * (1 - rest / c.repeatDays) * wearSoft;
  n += Math.min(rest, 60) / 60 * (r.rotate ? 0.4 : 0.08);
  return n;
}

/** Scores a complete combination: colour, pattern, formality agreement, warmth, taste and repetition. */
export function comboScore(ps: Piece[], r: StyleRequest, c: StyleContext) {
  const body = ps.filter((p) => !["watch", "bag"].includes(slotOf(p.subtype)));
  let harmony = 0, worst = 1, n = 0;
  for (let i = 0; i < body.length; i++) for (let j = i + 1; j < body.length; j++) {
    const h = pairHarmony({ hex: body[i].colorHex, name: body[i].colorName }, { hex: body[j].colorHex, name: body[j].colorName }).score;
    harmony += h; worst = Math.min(worst, h); n++;
  }
  harmony = n ? harmony / n : 0.7;
  const patterned = body.filter((p) => ["Striped", "Checked", "Printed", "Embroidered"].includes(p.pattern)).length;
  const f = ps.filter((p) => slotOf(p.subtype) !== "watch").map((p) => p.formality);
  const spread = Math.max(...f) - Math.min(...f);
  const mean = f.reduce((a, b) => a + b, 0) / f.length;
  const warm = Math.abs(warmthOf(ps) - warmthTarget(tempOf(r.weather)));
  let pairs = 0;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pairs += c.taste.pairs[pairKey(ps[i].id, ps[j].id)] ?? 0;
  const sig = signature(ps.map((p) => p.id));
  const last = c.wornOn.get(sig);
  return (
    1.5 * harmony + 0.5 * worst - 0.35 * Math.max(0, patterned - 1) - 0.18 * Math.max(0, spread - 1) - 0.4 * Math.abs(mean - r.formality)
    - 0.13 * warm + 0.35 * clamp(pairs, -1.5, 1.5) - (c.taste.rejected.has(sig) ? 3 : 0) - (last && daysBetween(last, c.today) < c.repeatDays ? 1.2 : 0)
    + ps.reduce((a, p) => a + pieceScore(p, r, c), 0) / ps.length * 1.6
  );
}

const JARRING: [string[], string[]][] = [
  [["Shorts", "Joggers"], ["Dress shoes", "Loafers", "Heels", "Blazer", "Overcoat", "Trench coat", "Tie"]],
  [["Suit", "Saree"], ["Hoodie", "Sweatshirt", "Cardigan", "Denim jacket", "Bomber", "Puffer", "Blazer", "Sneakers", "Sandals", "Beanie"]],
  [["Pheran"], ["Overcoat", "Trench coat", "Puffer", "Blazer", "Bomber", "Leather jacket", "Heels", "Denim jacket", "Nehru jacket", "Hoodie", "Sweater", "Cardigan", "Sweatshirt"]],
  [["Hoodie"], ["Blazer", "Tie", "Dress shoes", "Trousers", "Loafers", "Nehru jacket"]],
  [["Kurta"], ["Sneakers", "Hoodie", "Sweatshirt", "Tie", "Blazer", "Bomber", "Skirt", "Shorts", "Joggers", "Puffer"]],
  [["Nehru jacket"], ["Shorts", "Joggers", "T-shirt", "Tank top", "Sneakers", "Skirt", "Sweater", "Cardigan", "Sweatshirt"]],
  [["Dress", "Jumpsuit"], ["Tie", "Dress shoes", "Hoodie"]],
  [["Tie"], ["T-shirt", "Polo shirt", "Tank top", "Turtleneck", "Blouse", "Jeans", "Casual shirt"]],
  [["Skirt"], ["Dress shoes", "Tie", "Hoodie"]],
  [["Churidar"], ["T-shirt", "Shirt", "Polo shirt", "Hoodie", "Sweatshirt", "Sneakers", "Casual shirt", "Blazer", "Bomber", "Heels", "Turtleneck", "Boots", "Dress shoes", "Sweater", "Cardigan", "Puffer", "Denim jacket", "Leather jacket"]],
];
const TRADITIONAL = ["Kurta", "Pheran", "Nehru jacket", "Saree", "Churidar", "Dress"];
export function isJarring(ps: Piece[]) {
  const have = new Set(ps.map((p) => p.subtype));
  // Embroidered shoes belong with traditional or soft pieces, not with western tailoring.
  if (ps.some((p) => p.pattern === "Embroidered" && slotOf(p.subtype) === "shoes") && ps.length > 2 && !TRADITIONAL.some((x) => have.has(x))) return true;
  return JARRING.some(([a, b]) => a.some((x) => have.has(x)) && b.some((x) => have.has(x)));
}
/** A wearable outfit covers the body and has shoes. */
export function isComplete(ps: Piece[]) {
  const slots = ps.map((p) => slotOf(p.subtype));
  const once = (["top", "mid", "outer", "bottom", "onepiece", "shoes", "bag", "watch"] as Slot[]).every((s) => slots.filter((x) => x === s).length <= 1);
  const covered = slots.includes("onepiece") ? !slots.includes("bottom") || ps.some((p) => p.subtype === "Pheran") : (slots.includes("top") || slots.includes("mid")) && slots.includes("bottom");
  return once && covered && slots.includes("shoes");
}

export function suggest(all: Piece[], req: StyleRequest, given: StyleContext): Suggestion[] {
  // Clothes are scored before a bag, watch or belt is added, so "worn lately" and
  // "turned down" have to match on the clothes alone as well.
  const known = new Map(all.map((p) => [p.id, p]));
  const clothes = (sig: string) => { const ps = sig.split("+").map((id) => known.get(id)); return ps.every((p): p is Piece => !!p) ? core(ps) : sig; };
  const wornOn = new Map(given.wornOn);
  for (const [sig, day] of given.wornOn) { const k = clothes(sig); if ((wornOn.get(k) ?? "") < day) wornOn.set(k, day); }
  const ctx: StyleContext = { ...given, wornOn, taste: { ...given.taste, rejected: new Set([...given.taste.rejected].flatMap((s) => [s, clothes(s)])) } };
  const r = { ...req, weather: req.weather ?? (req.season ? seasonTemp[req.season] : null) };
  const must = (r.include ?? []).map((id) => all.find((p) => p.id === id)).filter((p): p is Piece => !!p);
  const mustIds = new Set(must.map((p) => p.id));
  const banned = new Set(r.exclude ?? []), bannedTypes = new Set(r.excludeSubtypes ?? []);
  const pool = all.filter((p) => mustIds.has(p.id) || (!banned.has(p.id) && !bannedTypes.has(p.subtype)));
  const rank = new Map(pool.map((p) => [p.id, pieceScore(p, r, ctx)]));
  const bySlot = (s: Slot, max: number): Piece[] => {
    const forced = must.filter((p) => slotOf(p.subtype) === s);
    return forced.length ? forced : pool.filter((p) => slotOf(p.subtype) === s).sort((a, b) => rank.get(b.id)! - rank.get(a.id)!).slice(0, max);
  };
  const temp = tempOf(r.weather), want = warmthTarget(temp);
  const wantsOnePiece = must.some((p) => slotOf(p.subtype) === "onepiece");
  const wantsSeparates = must.some((p) => ["top", "bottom"].includes(slotOf(p.subtype)));
  const bases: Piece[][] = [];
  if (!wantsOnePiece) for (const a of bySlot("top", 14)) for (const b of bySlot("bottom", 10)) bases.push([a, b]);
  if (!wantsSeparates) for (const o of bySlot("onepiece", 8)) bases.push([o]);
  const shoes = bySlot("shoes", 9), mids = bySlot("mid", 7), outers = bySlot("outer", 8);
  const mustMid = mids.some((p) => mustIds.has(p.id)), mustOuter = outers.some((p) => mustIds.has(p.id));

  const best = (base: Piece[], options: Piece[]) => {
    let top: Piece[] | null = null, score = comboScore(base, r, ctx);
    for (const o of options) {
      const next = [...base, o];
      if (isJarring(next)) continue;
      const s = comboScore(next, r, ctx);
      if (s > score) { score = s; top = next; }
    }
    return top ?? base;
  };
  const forceBest = (base: Piece[], options: Piece[]) =>
    options.map((o) => [...base, o]).filter((x) => !isJarring(x)).sort((x, y) => comboScore(y, r, ctx) - comboScore(x, r, ctx))[0];

  const found: { ps: Piece[]; score: number }[] = [];
  for (const base of bases) {
    if (isJarring(base)) continue;
    for (const shoe of shoes) {
      let ps = [...base, shoe];
      if (isJarring(ps)) continue;
      const need = want - warmthOf(ps);
      // Layer up only when the weather calls for it, or the dress code gains from a jacket.
      if (mustMid || need > 1.2) ps = (mustMid || need > 2.2 ? forceBest(ps, mids) : best(ps, mids)) ?? ps;
      const still = want - warmthOf(ps);
      const smart = r.formality >= 3.8 && temp < 27 && !ps.some((p) => p.formality >= 5);
      if (mustOuter || still > 0.8 || smart) ps = (mustOuter || still > 1.4 || smart ? forceBest(ps, outers) : best(ps, outers)) ?? ps;
      if (must.some((m) => !ps.includes(m) && !["bag", "watch", "accessory"].includes(slotOf(m.subtype)))) continue;
      found.push({ ps, score: comboScore(ps, r, ctx) });
    }
  }
  found.sort((a, b) => b.score - a.score);

  // Pick a varied set: each pick makes near-copies of itself less attractive.
  const seen = new Set(r.seen ?? []);
  const picked: { ps: Piece[]; score: number }[] = [];
  const uses = new Map<string, number>();
  const candidates = found.slice(0, 600);
  while (picked.length < r.count && candidates.length) {
    let bi = -1, bs = -Infinity;
    candidates.forEach((c, i) => {
      let s = c.score;
      for (const p of c.ps) if (!mustIds.has(p.id)) s -= (uses.get(p.id) ?? 0) * (["top", "onepiece", "mid"].includes(slotOf(p.subtype)) ? 0.55 : 0.24);
      if (s > bs) { bs = s; bi = i; }
    });
    const [pick] = candidates.splice(bi, 1);
    const done = finish(pick.ps, r, ctx, must, bySlot, uses);
    const sig = signature(done.map((p) => p.id));
    if (seen.has(sig) || ctx.taste.rejected.has(sig) || ctx.taste.rejected.has(core(done)) || picked.some((x) => core(x.ps) === core(done))) continue;
    seen.add(sig);
    done.forEach((p) => uses.set(p.id, (uses.get(p.id) ?? 0) + 1));
    picked.push({ ps: done, score: pick.score });
  }
  return picked.map(({ ps, score }) => ({ itemIds: ps.map((p) => p.id), score, title: titleFor(ps, r), why: explain(ps, r, ctx) }));
}
const core = (ps: Piece[]) => signature(ps.filter((p) => !["bag", "watch", "accessory"].includes(slotOf(p.subtype))).map((p) => p.id));

/** Adds a bag, a watch and at most two accessories where they help. */
function finish(ps: Piece[], r: StyleRequest, c: StyleContext, must: Piece[], bySlot: (s: Slot, n: number) => Piece[], uses: Map<string, number>) {
  const out = [...ps];
  const temp = tempOf(r.weather);
  const fresh = (p: Piece) => (uses.get(p.id) ?? 0) * 0.3;
  const add = (options: Piece[], min: number) => {
    const best = options.filter((o) => !out.includes(o) && !isJarring([...out, o]) && Math.abs(o.formality - r.formality) <= (slotOf(o.subtype) === "bag" ? 1.2 : 1.8))
      .map((o) => ({ o, s: pieceScore(o, r, c) + out.reduce((n, p) => n + pairHarmony({ hex: p.colorHex, name: p.colorName }, { hex: o.colorHex, name: o.colorName }).score, 0) / out.length - fresh(o) }))
      .sort((a, b) => b.s - a.s)[0];
    if (best && best.s > min) out.push(best.o);
  };
  must.filter((m) => ["bag", "watch", "accessory"].includes(slotOf(m.subtype)) && !out.includes(m)).forEach((m) => out.push(m));
  if (!out.some((p) => slotOf(p.subtype) === "watch")) add(bySlot("watch", 6), 0.9);
  if (!out.some((p) => slotOf(p.subtype) === "bag")) add(bySlot("bag", 6), 1);
  const acc = bySlot("accessory", 20);
  const hasBottom = out.some((p) => ["Trousers", "Chinos", "Jeans"].includes(p.subtype));
  if (temp < 13) add(acc.filter((p) => ["Scarf", "Shawl", "Beanie"].includes(p.subtype)), 0.9);
  else if (temp > 24 && r.formality < 3.6) add(acc.filter((p) => p.subtype === "Sunglasses"), 0.9);
  if (hasBottom && !out.some((p) => p.subtype === "Belt")) {
    const shoe = out.find((p) => slotOf(p.subtype) === "shoes");
    add(acc.filter((p) => p.subtype === "Belt" && (!shoe || shoe.subtype === "Sneakers" || labDistance(shoe.colorHex, p.colorHex) < 32)), 0.95);
  }
  return out;
}

/** Same outfit with one piece changed, best first. Used for "swap this". */
export function alternatives(all: Piece[], current: Piece[], replaceId: string, r: StyleRequest, c: StyleContext, max = 6) {
  const old = current.find((p) => p.id === replaceId);
  if (!old) return [];
  const rest = current.filter((p) => p.id !== replaceId);
  return all
    .filter((p) => slotOf(p.subtype) === slotOf(old.subtype) && !current.some((x) => x.id === p.id))
    .map((p) => ({ p, ok: !isJarring([...rest, p]), s: comboScore([...rest, p], r, c) }))
    .sort((a, b) => Number(b.ok) - Number(a.ok) || b.s - a.s)
    .slice(0, max)
    .map((x) => x.p);
}

const list = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const MOODS: Record<number, string[]> = { 1: ["Off duty", "Slow morning"], 2: ["Easy", "Everyday", "Weekend"], 3: ["Smart ease", "Polished", "City"], 4: ["Tailored", "Sharp", "Boardroom"], 5: ["Occasion", "Ceremony", "Formal"] };
function titleFor(ps: Piece[], r: StyleRequest) {
  const lead = ps.find((p) => slotOf(p.subtype) === "outer") ?? ps.find((p) => ["onepiece", "mid"].includes(slotOf(p.subtype))) ?? ps[0];
  const second = ps.find((p) => p !== lead && ["bottom", "top"].includes(slotOf(p.subtype)));
  const mood = MOODS[Math.round(clamp(r.formality, 1, 5))];
  const pick = mood[[...lead.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % mood.length];
  return second && second.colorName !== lead.colorName ? `${lead.colorName} and ${lower(second.colorName)}, ${lower(pick)}` : `${pick} in ${lower(lead.colorName)}`;
}

const REASON: Record<Harmony, (a: string, b: string) => string> = {
  tonal: (a, b) => `${a} and ${b} share a colour family, which reads calm and deliberate`,
  "neutral-contrast": (a, b) => `${a} against ${b} gives clean light-and-dark contrast`,
  "neutral-soft": (a, b) => `${a} and ${b} are quiet neutrals that sit close together`,
  accent: (a, b) => `${a} and ${b} let one colour do the talking over a neutral`,
  analogous: (a, b) => `${a} and ${b} are neighbours on the colour wheel, so they blend easily`,
  complementary: (a, b) => `${a} and ${b} are opposites on the colour wheel, for a confident contrast`,
  close: (a, b) => `${a} and ${b} are close in depth, so the texture carries the look`,
  clash: (a, b) => `${a} with ${b} is a bold pairing`,
};
/** Plain reasons, taken from the same facts the score used. */
export function explain(ps: Piece[], r: StyleRequest, c: StyleContext): string[] {
  const why: string[] = [];
  const name = (p: Piece) => `the ${lower(p.name)}`;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const body = ps.filter((p) => ["top", "mid", "outer", "bottom", "onepiece"].includes(slotOf(p.subtype)));
  const [a, b] = body.length > 1 ? [body.at(-1)!, body[0] === body.at(-1) ? body[1] : body[body.length > 2 ? 1 : 0]] : [body[0], ps.find((p) => slotOf(p.subtype) === "shoes")!];
  const h = pairHarmony({ hex: a.colorHex, name: a.colorName }, { hex: b.colorHex, name: b.colorName });
  why.push(cap(REASON[h.kind](name(a), name(b))) + ".");
  const w = r.weather;
  if (w) {
    const layers = ps.filter((p) => ["mid", "outer"].includes(slotOf(p.subtype)) || ["Scarf", "Shawl", "Beanie", "Pheran"].includes(p.subtype));
    if (tempOf(w) < 15 && layers.length) why.push(`${cap(list(layers.map(name)))} ${layers.length > 1 ? "handle" : "handles"} a day of ${w.low} to ${w.high}°C.`);
    else if (tempOf(w) > 25) why.push(`Kept light for a high of ${w.high}°C.`);
  }
  const loved = ps.find((p) => c.lovedColors.includes(p.colorName) || (c.taste.colors[p.colorName] ?? 0) > 0.25);
  const rested = [...body].filter((p) => (p.lastWorn ? daysBetween(p.lastWorn, c.today) > 30 : p.wears === 0)).sort((x, y) => (x.lastWorn ?? "") < (y.lastWorn ?? "") ? -1 : 1)[0];
  if (rested) why.push(rested.lastWorn ? `Brings back ${name(rested)}, last worn ${ago(rested.lastWorn, c.today)}.` : `Gives ${name(rested)} a first outing.`);
  else if (loved) why.push(`Uses ${lower(loved.colorName)}, a colour you lean towards.`);
  return why.slice(0, 3);
}
