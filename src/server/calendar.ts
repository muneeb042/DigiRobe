import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { addDays, daysBetween } from "@/lib/dates";
import { dayInput, loadProfile, requireOwned } from "./closet";
import { getDb, t } from "./db";
import { AppError, notFound } from "./errors";
import { forecast } from "./weather";

export const entryInput = z.object({
  day: dayInput,
  outfitId: z.uuid(),
  occasion: z.string().trim().min(1).max(40).default("Everyday"),
  notes: z.string().trim().max(500).default(""),
});
export const entryPatch = z.object({
  day: dayInput.optional(), outfitId: z.uuid().optional(), occasion: z.string().trim().min(1).max(40).optional(),
  notes: z.string().trim().max(500).optional(), status: z.enum(["planned", "worn", "skipped"]).optional(),
});
type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0];

const checkDay = (day: string, today: string, worn: boolean) => {
  if (Math.abs(daysBetween(today, day)) > 730) throw new AppError(422, "Pick a day within two years of today.");
  // One day of slack, because "today" differs between time zones.
  if (worn && day > addDays(today, 1)) throw new AppError(422, "That day has not happened yet.");
};
async function outfitSnapshot(userId: string, outfitId: string) {
  const db = await getDb();
  const [o] = await db.select().from(t.outfits).where(and(eq(t.outfits.userId, userId), eq(t.outfits.id, outfitId)));
  if (!o) throw notFound("That outfit");
  const pieces = await db.select({ id: t.outfitItems.itemId }).from(t.outfitItems).where(eq(t.outfitItems.outfitId, outfitId)).orderBy(t.outfitItems.z);
  return { outfitId, outfitName: o.name, itemIds: pieces.map((p) => p.id) };
}
export async function planOutfit(userId: string, input: z.infer<typeof entryInput>, today: string, worn = false) {
  checkDay(input.day, today, worn);
  const db = await getDb();
  const snap = await outfitSnapshot(userId, input.outfitId);
  const profile = await loadProfile(userId);
  const weather = (await forecast(profile, [input.day]))[input.day];
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(t.calendarEntries).values({ ...input, ...snap, userId, weather, status: worn ? "worn" : "planned" }).returning();
    if (worn) await logWears(tx, userId, row.day);
    return { id: row.id };
  });
}
export async function patchEntry(userId: string, id: string, patch: z.infer<typeof entryPatch>, today: string) {
  const db = await getDb();
  const mine = and(eq(t.calendarEntries.userId, userId), eq(t.calendarEntries.id, id));
  const [before] = await db.select().from(t.calendarEntries).where(mine);
  if (!before) throw notFound("That plan");
  const next = { ...before, ...patch };
  checkDay(next.day, today, next.status === "worn");
  const snap = patch.outfitId && patch.outfitId !== before.outfitId ? await outfitSnapshot(userId, patch.outfitId) : {};
  await db.transaction(async (tx) => {
    await tx.update(t.calendarEntries).set({ ...patch, ...snap }).where(mine);
    if (before.status === "worn" || next.status === "worn") {
      await tx.delete(t.wears).where(and(eq(t.wears.userId, userId), eq(t.wears.entryId, id)));
      for (const d of new Set([before.day, next.day])) await logWears(tx, userId, d);
    }
  });
}
export async function removeEntry(userId: string, id: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [gone] = await tx.delete(t.calendarEntries).where(and(eq(t.calendarEntries.userId, userId), eq(t.calendarEntries.id, id))).returning();
    if (!gone) throw notFound("That plan");
    if (gone.status === "worn") await logWears(tx, userId, gone.day);
  });
}
/** Brings the wear log for one day in line with the outfits marked worn. A piece counts once a day. */
async function logWears(tx: Tx, userId: string, day: string) {
  const worn = await tx.select().from(t.calendarEntries).where(and(eq(t.calendarEntries.userId, userId), eq(t.calendarEntries.day, day), eq(t.calendarEntries.status, "worn")));
  const owned = new Set((await tx.select({ id: t.items.id }).from(t.items).where(eq(t.items.userId, userId))).map((r) => r.id));
  const rows = worn.flatMap((e) => e.itemIds.filter((i) => owned.has(i)).map((itemId) => ({ userId, itemId, day, entryId: e.id })));
  if (rows.length) await tx.insert(t.wears).values(rows).onConflictDoNothing();
}
/** Logs or removes a single piece worn on its own, outside any outfit. */
export async function toggleWear(userId: string, itemId: string, day: string, on: boolean, today: string) {
  await requireOwned(userId, [itemId]);
  checkDay(day, today, true);
  const db = await getDb();
  if (on) await db.insert(t.wears).values({ userId, itemId, day }).onConflictDoNothing();
  else {
    const mine = and(eq(t.wears.userId, userId), eq(t.wears.itemId, itemId), eq(t.wears.day, day));
    const [row] = await db.select().from(t.wears).where(mine);
    if (row?.entryId) throw new AppError(409, "That wear belongs to an outfit on your calendar. Change it there.");
    await db.delete(t.wears).where(mine);
  }
}
