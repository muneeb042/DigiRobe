import { describe, expect, it } from "vitest";
import { slotOf } from "@/lib/domain";
import { defaultContext, isComplete, suggest } from "@/lib/styling/engine";
import { parseRequest } from "@/lib/styling/parse";
import { evaluate, findGaps, isDuplicate } from "@/lib/styling/shopping";
import { learnTaste, signature } from "@/lib/styling/taste";
import type { DayWeather, Piece } from "@/lib/types";
import { DEMO_ITEMS } from "@/server/demo/wardrobe";
import { vetReply } from "@/server/stylist";

const today = "2026-12-23";
const closet: Piece[] = DEMO_ITEMS.map((d) => ({ ...d.values, id: d.slug, lastWorn: null, wears: d.wears, favourite: false }) as unknown as Piece);
const owned = new Set(closet.map((p) => p.id));
const by = new Map(closet.map((p) => [p.id, p]));
const cold: DayWeather = { high: 4, low: -3, code: 71, rain: 60, source: "live" }, hot: DayWeather = { high: 34, low: 25, code: 0, rain: 0, source: "live" };
const ask = (text: string, weather: DayWeather | null = null, pieces = closet) => parseRequest(text, pieces, { weather, season: "Winter", formality: 3 });
const ctx = defaultContext(today);

describe("outfit suggestions", () => {
  it.each(["Suggest five smart-casual outfits using my existing clothes.", "What should I wear today?", "Something for a wedding", "Dinner on a cold evening, no jeans", "gym", "Office tomorrow, wear my navy blazer"])("%s: complete, distinct, owned", (text) => {
    const picks = suggest(closet, ask(text), ctx);
    expect(picks.length).toBeGreaterThan(0);
    for (const p of picks) { expect(p.itemIds.every((i) => owned.has(i))).toBe(true); expect(isComplete(p.itemIds.map((i) => by.get(i)!))).toBe(true); expect(p.why.length).toBeGreaterThan(0); }
    expect(new Set(picks.map((p) => signature(p.itemIds))).size).toBe(picks.length);
  });
  it("gives the number asked for", () => expect(suggest(closet, ask("Suggest five smart-casual outfits"), ctx)).toHaveLength(5));
  it("dresses for the temperature", () => {
    const warmth = (w: DayWeather) => { const p = suggest(closet, ask("What should I wear today?", w), ctx)[0]; return p.itemIds.reduce((n, i) => n + by.get(i)!.warmth, 0); };
    expect(warmth(cold)).toBeGreaterThan(warmth(hot) + 2);
  });
  it("leaves out what the wearer excludes and keeps what they name", () => {
    for (const p of suggest(closet, ask("Dinner outfits, no jeans"), ctx)) expect(p.itemIds.some((i) => by.get(i)!.subtype === "Jeans")).toBe(false);
    for (const p of suggest(closet, ask("Style my camel overcoat"), ctx)) expect(p.itemIds).toContain("coat-camel");
  });
  it("does not repeat a combination worn yesterday", () => {
    const req = ask("What should I wear today?", cold), first = suggest(closet, { ...req, count: 1 }, ctx)[0];
    const again = suggest(closet, { ...req, count: 1 }, { ...ctx, wornOn: new Map([[signature(first.itemIds), "2026-12-22"]]) })[0];
    const clothes = (ids: string[]) => signature(ids.filter((i) => !["bag", "watch", "accessory"].includes(slotOf(by.get(i)!.subtype))));
    expect(clothes(again.itemIds)).not.toBe(clothes(first.itemIds));
  });
  it("never brings back a rejected combination", () => {
    const req = { ...ask("What should I wear today?", cold), count: 1 }, first = suggest(closet, req, ctx)[0];
    const taste = learnTaste([{ itemIds: first.itemIds, weight: -1 }], by);
    expect(suggest(closet, { ...req, count: 5 }, { ...ctx, taste }).map((p) => signature(p.itemIds))).not.toContain(signature(first.itemIds));
  });
  it("returns nothing when an outfit is impossible", () => expect(suggest(closet.filter((p) => slotOf(p.subtype) !== "shoes"), ask("anything"), ctx)).toEqual([]));
});

describe("understanding a request", () => {
  it("reads count, occasion and exclusions", () => { const r = ask("Three outfits for a wedding, no black"); expect(r.count).toBe(3); expect(r.occasion).toBe("Wedding"); });
  it("only opens the door to purchases when asked", () => { expect(ask("What should I wear?").wantsPurchase).toBe(false); expect(ask("Suggest five smart-casual outfits using my existing clothes").wantsPurchase).toBe(false); expect(ask("What should I buy next?").wantsPurchase).toBe(true); });
});

describe("answers from the AI model are checked", () => {
  const codes = new Map([["c1", by.get("shirt-white")!], ["c2", by.get("jeans-indigo")!], ["c3", by.get("boots-tan")!], ["c4", by.get("shirt-blue")!]]);
  const o = (items: string[]) => ({ title: "x", items, occasion: "Work", why: ["y"] });
  const buy = [{ name: "Red scarf", subtype: "Scarf", color: "Red", why: "z" }];
  it("drops outfits with an unknown code, unfinished ones and repeats", () => {
    const r = vetReply({ reply: "", outfits: [o(["c1", "c2", "c3"]), o(["c1", "c2", "c3", "c99"]), o(["c1", "c2"]), o(["c3", "c2", "c1"]), o(["c4", "c2", "c3"])], purchases: buy }, codes, false, new Set());
    expect(r.outfits.map((x) => x.itemIds)).toEqual([["shirt-white", "jeans-indigo", "boots-tan"], ["shirt-blue", "jeans-indigo", "boots-tan"]]);
    expect(r.dropped).toBe(3); expect(r.purchases).toEqual([]);
  });
  it("passes purchases on only when asked", () => expect(vetReply({ reply: "", outfits: [], purchases: buy }, codes, true, new Set()).purchases).toHaveLength(1));
});

describe("shopping", () => {
  it("spots a duplicate and says so", () => {
    const twin = { ...by.get("shirt-blue")!, id: "new" };
    expect(isDuplicate(twin, by.get("shirt-blue")!)).toBe(true);
    const v = evaluate(twin, closet, ctx, 200000);
    expect(v.duplicates[0].id).toBe("shirt-blue"); expect(v.verdict).not.toBe("Worth it");
  });
  it("shows combinations that include the prospective piece", () => { const v = evaluate({ ...by.get("coat-camel")!, id: "new" }, closet.filter((p) => p.id !== "coat-camel"), ctx, null); expect(v.combos.length).toBeGreaterThan(0); expect(v.combos.every((c) => c.itemIds.includes("new"))).toBe(true); });
  it("finds a missing basic", () => expect(findGaps(closet.filter((p) => slotOf(p.subtype) !== "shoes")).some((g) => g.subtypes.some((s) => slotOf(s) === "shoes"))).toBe(true));
});
