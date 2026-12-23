/** Runs the real queries against Postgres: PGlite in a temporary folder, or DATABASE_URL when it is set. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "digirobe-"));
process.env.WEATHER = "off";
delete process.env.ANTHROPIC_API_KEY;
if (process.env.DATABASE_URL) process.env.AUTO_MIGRATE = "1";
const { getDb, t } = await import("@/server/db");
const { createDemo } = await import("@/server/demo/seed");
const closet = await import("@/server/closet"), calendar = await import("@/server/calendar"), stylist = await import("@/server/stylist"), wishes = await import("@/server/wishlist"), images = await import("@/server/images"), accounts = await import("@/server/accounts"), auth = await import("@/server/auth"), { limit } = await import("@/server/rate-limit");

const today = "2026-12-23";
let a: string, b: string, shirt: string, jeans: string, shoes: string, outfit: string;
const garment = (name: string, subtype: string, more = {}) => closet.itemInput.parse({ name, subtype, colorName: "Navy", colorHex: "#1d2a4d", formality: 3, warmth: 1, ...more });
const put = (itemId: string, z: number) => ({ itemId, x: 0.5, y: 0.5, w: 0.3, rotation: 0, z });
const person = async (n: string) => { const db = await getDb(); const [u] = await db.insert(t.users).values({ name: n, email: `${n}-${Date.now()}@example.com`, passwordHash: await auth.hashPassword("correct horse battery") }).returning(); await db.insert(t.profiles).values({ userId: u.id }); return u.id; };
const refused = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ status: expect.any(Number) });

beforeAll(async () => {
  [a, b] = [await person("a"), await person("b")];
  shirt = (await closet.createItem(a, garment("Shirt", "Shirt", { price: 200000, colorName: "White", colorHex: "#fafafa" }))).id;
  jeans = (await closet.createItem(a, garment("Jeans", "Jeans"))).id; shoes = (await closet.createItem(a, garment("Boots", "Boots", { colorName: "Brown", colorHex: "#6b4630" }))).id;
  outfit = (await closet.saveOutfit(a, closet.outfitInput.parse({ name: "One", pieces: [put(shirt, 0), put(jeans, 1), put(shoes, 2)] }))).id;
}, 60000);

describe("wears come from the calendar", () => {
  it("counts a piece once a day, follows a moved day, and undoes", async () => {
    const wears = async () => (await closet.loadCloset(a)).map((i) => i.wears).sort();
    const e = await calendar.planOutfit(a, calendar.entryInput.parse({ day: today, outfitId: outfit }), today);
    expect(await wears()).toEqual([0, 0, 0]);
    await calendar.patchEntry(a, e.id, { status: "worn" }, today); expect(await wears()).toEqual([1, 1, 1]);
    const again = await calendar.planOutfit(a, calendar.entryInput.parse({ day: today, outfitId: outfit }), today, true); expect(await wears()).toEqual([1, 1, 1]);
    await calendar.patchEntry(a, e.id, { day: "2026-12-21" }, today); expect(await wears()).toEqual([2, 2, 2]);
    await calendar.removeEntry(a, again.id); await calendar.patchEntry(a, e.id, { status: "planned" }, today); expect(await wears()).toEqual([0, 0, 0]);
  });
  it("refuses to log the future as worn", () => refused(calendar.planOutfit(a, calendar.entryInput.parse({ day: "2026-12-30", outfitId: outfit }), today, true)));
});

describe("one account cannot reach another", () => {
  it("in any write that takes an id", async () => {
    await refused(closet.updateItem(b, shirt, { name: "x" })); await refused(closet.deleteItem(b, shirt)); await refused(closet.requireOwned(b, [shirt]));
    await refused(closet.saveOutfit(b, closet.outfitInput.parse({ name: "x", pieces: [put(shirt, 0)] }))); await refused(closet.duplicateOutfit(b, outfit)); await refused(closet.deleteOutfit(b, outfit));
    await refused(calendar.planOutfit(b, calendar.entryInput.parse({ day: today, outfitId: outfit }), today)); await refused(calendar.toggleWear(b, shirt, today, true, today)); await refused(stylist.react(b, { itemIds: [shirt], verdict: 1, reason: "" })); await refused(stylist.swapOptions(b, { itemIds: [shirt], replaceId: shirt, today }));
  });
  it("in reads", async () => { expect(await closet.loadCloset(b)).toEqual([]); expect(await closet.loadLooks(b)).toEqual([]); expect(await closet.loadEntries(b)).toEqual([]); });
  it("through images", async () => {
    const img = await images.saveImage(a, await sharp({ create: { width: 40, height: 40, channels: 3, background: "#1d2a4d" } }).jpeg().toBuffer());
    expect((await images.readImage(a, img.id)).type).toBe("image/webp"); await refused(images.readImage(b, img.id)); await refused(closet.createItem(b, garment("x", "Shirt", { imageId: img.id })));
  });
  it("even if the code were wrong: the database refuses mixed ownership", async () => { const db = await getDb(); await expect(db.insert(t.wears).values({ userId: b, itemId: shirt, day: today })).rejects.toThrow(); });
});

describe("stylist", () => {
  it("answers from the closet, remembers the chat, and labels itself as rules", async () => {
    const r = await stylist.chat(a, { text: "What should I wear today?", today });
    expect(r.message.payload!.engine).toBe("rules"); expect(r.message.payload!.outfits[0].itemIds.sort()).toEqual([shirt, jeans, shoes].sort());
    expect(await stylist.loadMessages(a, r.chatId)).toHaveLength(2); await refused(stylist.chat(b, { chatId: r.chatId, text: "hi", today }));
  });
  it("asks for clothes when the closet is empty", async () => expect((await stylist.chat(b, { text: "Style me", today })).message.content).toContain("I need"));
  it("stops suggesting what was turned down", async () => { await stylist.react(a, { itemIds: [shirt, jeans, shoes], verdict: -1, reason: "" }); expect((await stylist.chat(a, { text: "What should I wear today?", today })).message.payload!.outfits).toEqual([]); await stylist.react(a, { itemIds: [shirt, jeans, shoes], verdict: 0, reason: "" }); });
});

describe("the rest", () => {
  it("turns a bought wish into a closet piece once", async () => {
    await wishes.addWish(a, wishes.wishInput.parse({ name: "Loafers", subtype: "Loafers", colorName: "Black", colorHex: "#1b1b1d", formality: 4, warmth: 1, price: 500000 }));
    const [w] = await wishes.loadWishes(a, today); expect(w.result.combos.length).toBeGreaterThan(0);
    await refused(wishes.buyWish(b, w.id, { day: today, size: "" })); await wishes.buyWish(a, w.id, { day: today, size: "42" }); expect((await closet.loadCloset(a)).filter((i) => i.name === "Loafers")).toHaveLength(1); await refused(wishes.buyWish(a, w.id, { day: today, size: "42" }));
  });
  it("rejects a file that is not a picture", () => refused(images.saveImage(a, Buffer.from("<svg onload=alert(1)>"))));
  it("limits repeated attempts", async () => { const k = `t-${Date.now()}`; await limit(k, 2, 60); await limit(k, 2, 60); await refused(limit(k, 2, 60)); });
  it("hashes passwords and checks them", async () => { const h = await auth.hashPassword("correct horse battery"); expect(h).not.toContain("horse"); expect(await auth.verifyPassword("correct horse battery", h)).toBe(true); expect(await auth.verifyPassword("wrong", h)).toBe(false); });
  it("fills a demo that is separate from everyone else", async () => {
    const id = await createDemo(today); const demo = typeof id === "string" ? id : (id as { id: string }).id;
    const items = await closet.loadCloset(demo); expect(items.length).toBeGreaterThan(50); expect((await closet.loadLooks(demo)).length).toBeGreaterThan(10); expect(items.some((i) => i.wears > 20)).toBe(true); expect((await closet.loadCloset(b)).length).toBe(0);
    await accounts.deleteAccount(demo, null);
  }, 60000);
  it("deletes an account with everything in it", async () => {
    await refused(accounts.deleteAccount(a, "wrong")); await accounts.deleteAccount(a, "correct horse battery"); await accounts.deleteAccount(b, "correct horse battery"); const db = await getDb();
    for (const table of [t.items, t.outfits, t.calendarEntries, t.wears, t.images, t.chats, t.messages, t.wishlist]) expect(await db.select().from(table).where(eq(table.userId, a))).toEqual([]);
  });
});
