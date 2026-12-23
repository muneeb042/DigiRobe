import "server-only";
import { randomBytes } from "node:crypto";
import { addDays, fromDay, seasonOf } from "@/lib/dates";
import { SEASONS, SUBTYPES } from "@/lib/domain";
import { autoLayout } from "@/lib/layout";
import { suggest, defaultContext } from "@/lib/styling/engine";
import { signature } from "@/lib/styling/taste";
import type { Piece } from "@/lib/types";
import { getDb, t } from "../db";
import { estimate } from "../weather";
import { DEMO_ITEMS, DEMO_WISHES } from "./wardrobe";

type Preset = { name: string; slugs: string[]; occasions: string[]; tags?: string[]; notes?: string; fav?: boolean; in?: string[] };
const PRESETS: Preset[] = [
  { name: "Monday, sorted", slugs: ["blazer-navy", "shirt-blue", "trousers-grey", "loafers-brown", "belt-brown", "watch-tan", "briefcase-brown"], occasions: ["Work", "Meeting"], tags: ["reliable"], fav: true, in: ["Work week"], notes: "The one that never needs a second look." },
  { name: "First snow", slugs: ["coat-camel", "cable-cream", "tee-white", "jeans-indigo", "boots-tan", "scarf-check"], occasions: ["Weekend", "Everyday"], tags: ["layers"], fav: true, in: ["Winter in Srinagar"] },
  { name: "All black, one watch", slugs: ["roll-black", "jeans-black", "derbies-black", "belt-black", "watch-steel"], occasions: ["Dinner", "Date night"], tags: ["evening"], fav: true, in: ["Evenings"] },
  { name: "Harbour stripe", slugs: ["tee-breton", "chinos-sand", "sneakers-white", "sunglasses-tort", "tote-canvas", "watch-tan"], occasions: ["Weekend", "Travel"], tags: ["summer"], in: ["Weekends"] },
  { name: "Eid morning", slugs: ["kurta-ivory", "churidar-white", "nehru-burgundy", "jutti-gold", "shawl-pashmina"], occasions: ["Festive", "Wedding"], tags: ["tradition"], fav: true, notes: "Press the kurta the night before." },
  { name: "Pheran weather", slugs: ["pheran-plum", "roll-black", "jeans-black", "boots-tan"], occasions: ["Everyday", "Festive"], tags: ["home"], in: ["Winter in Srinagar"] },
  { name: "Library stacks", slugs: ["hoodie-charcoal", "tee-white", "jeans-indigo", "sneakers-white", "backpack-navy"], occasions: ["Campus"], tags: ["easy"], in: ["Weekends"] },
  { name: "Tweed on a Tuesday", slugs: ["blazer-tweed", "roll-black", "jeans-indigo", "boots-tan", "belt-brown"], occasions: ["Work", "Dinner"], tags: ["texture"], in: ["Work week"] },
  { name: "Botanical garden", slugs: ["dress-teal", "jacket-denim", "sneakers-white", "bag-burgundy"], occasions: ["Weekend", "Date night"], tags: ["colour"] },
  { name: "Burgundy and cream", slugs: ["blouse-cream", "skirt-burgundy", "heels-black", "bag-burgundy", "watch-steel"], occasions: ["Dinner", "Party"], tags: ["evening"], in: ["Evenings"] },
  { name: "Grey day, good knit", slugs: ["sweater-grey", "shirt-white", "chinos-olive", "boots-tan", "watch-tan"], occasions: ["Work", "Everyday"], tags: ["layers"], in: ["Work week"] },
  { name: "Flannel and denim", slugs: ["shirt-flannel", "tee-white", "jeans-black", "boots-tan", "beanie-red"], occasions: ["Outdoors", "Weekend"], tags: ["easy"], in: ["Weekends"] },
  { name: "Presentation day", slugs: ["blazer-navy", "shirt-white", "trousers-grey", "derbies-black", "belt-black", "tie-navy", "watch-steel"], occasions: ["Meeting"], tags: ["formal"], in: ["Work week"] },
  { name: "Airport uniform", slugs: ["bomber-olive", "tee-black", "jeans-black", "sneakers-white", "backpack-navy"], occasions: ["Travel"], tags: ["easy"] },
];
/** Pieces shown first in "newest". The rest are mixed so categories do not clump. */
const FRONT = ["coat-camel", "tee-breton", "boots-tan", "pheran-plum", "jeans-indigo", "blazer-navy", "bag-burgundy", "cable-cream", "dress-teal", "sneakers-white", "shirt-flannel", "watch-tan"];
/** A small generator with a fixed seed, so each demo looks the same. */
const random = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

/** Creates a throwaway account with a full wardrobe and about ten weeks of history. */
export async function createDemo(today: string) {
  const db = await getDb();
  const rnd = random(20261);
  return db.transaction(async (tx) => {
    const [user] = await tx.insert(t.users).values({ name: "Noor", email: `${randomBytes(12).toString("hex")}@demo.invalid`, passwordHash: "none", isDemo: true }).returning({ id: t.users.id });
    const userId = user.id;
    await tx.insert(t.profiles).values({
      userId, aesthetics: ["Smart casual", "Classic", "Traditional"], lovedColors: ["Navy", "Cream", "Camel", "Burgundy"], avoidedColors: ["Orange", "Purple"], fits: ["Regular", "Tailored"], occasions: ["Work", "Campus", "Dinner"],
      about: "I walk a lot, feel the cold, and like one good texture per outfit.", place: "Srinagar, Jammu and Kashmir, India", latitude: 34.08, longitude: 74.8, onboardedAt: new Date(),
    });
    const start = Date.now();
    const rows = await tx.insert(t.items).values(DEMO_ITEMS.map((d, i) => ({ ...d.values, userId, purchasedOn: addDays(today, -Math.round(d.months * 30.4) - (i % 9)), createdAt: new Date(start - (FRONT.includes(d.slug) ? FRONT.indexOf(d.slug) : FRONT.length + ((i * 23) % DEMO_ITEMS.length)) * 36e5 * 20) }))).returning({ id: t.items.id });
    const id = new Map(DEMO_ITEMS.map((d, i) => [d.slug, rows[i].id]));
    const sub = new Map(DEMO_ITEMS.map((d) => [d.slug, d.values.subtype]));

    const names = ["Work week", "Weekends", "Evenings", "Winter in Srinagar"];
    const cols = new Map((await tx.insert(t.collections).values(names.map((name) => ({ userId, name }))).returning()).map((c) => [c.name, c.id]));
    const saved = await tx.insert(t.outfits).values(PRESETS.map((p, i) => ({ userId, name: p.name, notes: p.notes ?? "", occasions: p.occasions, tags: p.tags ?? [], favourite: !!p.fav, createdAt: new Date(start - (PRESETS.length - i) * 864e5 * 4) }))).returning({ id: t.outfits.id });
    await tx.insert(t.outfitItems).values(PRESETS.flatMap((p, i) => autoLayout(p.slugs.map((s) => ({ id: id.get(s)!, subtype: sub.get(s)! }))).map((q) => ({ ...q, outfitId: saved[i].id, userId }))));
    await tx.insert(t.collectionOutfits).values(PRESETS.flatMap((p, i) => (p.in ?? []).map((c) => ({ userId, outfitId: saved[i].id, collectionId: cols.get(c)! }))));

    // About ten weeks of wearing, leaning on favourites and on what the season allows.
    const wearsLeft = new Map(DEMO_ITEMS.map((d) => [d.slug, d.wears]));
    const past: (typeof t.calendarEntries.$inferInsert & { slugs: string[] })[] = [];
    let previous = -1;
    for (let back = 70; back >= 2; back--) {
      if (rnd() < 0.24) continue;
      const day = addDays(today, -back), season = seasonOf(day), weekend = [0, 6].includes(fromDay(day).getUTCDay());
      const fits = PRESETS.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== previous && !p.occasions.includes("Wedding") && (weekend ? p.occasions.some((o) => ["Weekend", "Dinner", "Outdoors", "Date night", "Everyday"].includes(o)) : p.occasions.some((o) => ["Work", "Campus", "Everyday", "Meeting"].includes(o))) &&
        p.slugs.every((s) => { const it = DEMO_ITEMS.find((d) => d.slug === s)!; return it.values.seasons.includes(season) && (wearsLeft.get(s) ?? 0) > 0; }));
      if (!fits.length) continue;
      const pool = fits.flatMap((f) => (f.p.fav ? [f, f] : [f]));
      const { p, i } = pool[Math.floor(rnd() * pool.length)];
      previous = i;
      p.slugs.forEach((s) => wearsLeft.set(s, wearsLeft.get(s)! - 1));
      past.push({ userId, day, outfitId: saved[i].id, outfitName: p.name, itemIds: p.slugs.map((s) => id.get(s)!), occasion: p.occasions[0], status: "worn", weather: estimate(day, 34.08), slugs: p.slugs });
    }
    const plan = (offset: number, name: string, occasion: string, notes = "") => {
      const i = PRESETS.findIndex((p) => p.name === name), day = addDays(today, offset);
      return { userId, day, outfitId: saved[i].id, outfitName: name, itemIds: PRESETS[i].slugs.map((s) => id.get(s)!), occasion, notes, status: "planned" as const, weather: estimate(day, 34.08) };
    };
    const planned = [plan(-1, "Grey day, good knit", "Work"), plan(1, "Monday, sorted", "Meeting", "Supervisor at 11"), plan(3, "First snow", "Weekend"), plan(6, "Presentation day", "Meeting", "Bring the clicker"), plan(9, "All black, one watch", "Dinner")];
    const entries = await tx.insert(t.calendarEntries).values([...past.map(({ slugs: _s, ...e }) => e), ...planned]).returning({ id: t.calendarEntries.id, status: t.calendarEntries.status });
    if (past.length) await tx.insert(t.wears).values(past.flatMap((e, i) => e.itemIds!.map((itemId) => ({ userId, itemId, day: e.day, entryId: entries[i].id })))).onConflictDoNothing();
    // Whatever the history did not cover counts as wears from before DigiRobe.
    for (const d of DEMO_ITEMS) if (wearsLeft.get(d.slug)) await tx.update(t.items).set({ priorWears: wearsLeft.get(d.slug)! }).where(eqId(id.get(d.slug)!));

    await tx.insert(t.wishlist).values(DEMO_WISHES.map((w) => ({
      ...strip(w), userId, category: SUBTYPES[w.subtype].category, formality: SUBTYPES[w.subtype].formality, warmth: SUBTYPES[w.subtype].warmth, seasons: w.subtype === "Raincoat" ? ["Spring", "Summer", "Autumn"] : w.colorName === "Pink" ? ["Spring", "Summer"] : [...SEASONS], price: w.price * 100, stockImage: `/demo/${w.slug}.webp`,
    })));
    const boards = await tx.insert(t.boards).values([{ userId, name: "Quiet winter" }, { userId, name: "Colour notes" }]).returning({ id: t.boards.id });
    await tx.insert(t.pins).values([
      ...["coat-camel", "cable-cream", "shawl-pashmina"].map((s) => ({ userId, boardId: boards[0].id, stockImage: `/demo/${s}.webp` })), { userId, boardId: boards[0].id, colorHex: "#b98a55", note: "Camel with everything" }, { userId, boardId: boards[0].id, note: "Texture first, colour second." },
      { userId, boardId: boards[1].id, colorHex: "#6b2232", note: "Burgundy instead of red" }, { userId, boardId: boards[1].id, colorHex: "#ede3cf" }, { userId, boardId: boards[1].id, stockImage: "/demo/pheran-plum.webp" }, { userId, boardId: boards[1].id, colorHex: "#1f2b4a" },
    ]);

    const likes = [0, 1, 2, 7].map((i) => ({ slugs: PRESETS[i].slugs, verdict: 1, reason: "" }));
    const nos = [{ slugs: ["shirt-flannel", "chinos-sand", "sneakers-white"], verdict: -1, reason: "colours" }, { slugs: ["tee-breton", "shorts-olive", "sandals-brown"], verdict: -1, reason: "shapes" }];
    await tx.insert(t.feedback).values([...likes, ...nos].map((f) => { const ids = f.slugs.map((s) => id.get(s)!); return { userId, itemIds: ids, signature: signature(ids), verdict: f.verdict, reason: f.reason }; }));

    const pieces: Piece[] = DEMO_ITEMS.map((d) => ({ ...d.values, id: id.get(d.slug)!, wears: d.wears, lastWorn: null }));
    const picks = suggest(pieces, { count: 3, occasion: "Dinner", formality: 3.4, weather: estimate(today, 34.08), season: seasonOf(today) }, { ...defaultContext(today), lovedColors: ["Navy", "Cream", "Camel", "Burgundy"] });
    const [chat] = await tx.insert(t.chats).values({ userId, title: "Dinner on a cold evening" }).returning({ id: t.chats.id });
    await tx.insert(t.messages).values([
      { userId, chatId: chat.id, role: "user" as const, content: "Dinner on a cold evening, smart casual. Three ideas please.", createdAt: new Date(start - 2000) },
      { userId, chatId: chat.id, role: "assistant" as const, content: `Here are ${picks.length} outfits from your closet, for dinner and cold weather.`, payload: { engine: "rules" as const, outfits: picks.map((p) => ({ title: p.title, itemIds: p.itemIds, why: p.why, occasion: "Dinner" })), purchases: [] }, createdAt: new Date(start - 1000) },
    ]);
    return userId;
  });
}
import { eq } from "drizzle-orm";
const eqId = (id: string) => eq(t.items.id, id);
const strip = ({ slug: _s, ...rest }: (typeof DEMO_WISHES)[number]) => rest;
