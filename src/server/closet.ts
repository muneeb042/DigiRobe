import "server-only";
import { and, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { COLOR_NAMES } from "@/lib/color";
import { CATEGORIES, FITS, ITEM_STATUS, MATERIALS, PATTERNS, SEASONS, SUBTYPES, SUBTYPE_NAMES } from "@/lib/domain";
import type { Entry, Garment, Look, Piece } from "@/lib/types";
import { getDb, t } from "./db";
import { AppError, notFound } from "./errors";
import { ownImage, sweepImages } from "./images";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date").refine((d) => !Number.isNaN(Date.parse(d)), "Pick a real date");
export const dayInput = day;
export const garmentInput = z.object({
  name: z.string().trim().min(1, "Give this piece a name").max(80, "Keep the name under 80 characters"),
  subtype: z.enum(SUBTYPE_NAMES as [string, ...string[]], "Choose what kind of piece this is"),
  colorName: z.enum(COLOR_NAMES as [string, ...string[]], "Choose a colour"),
  colorHex: hex,
  accents: z.array(hex).max(4).default([]),
  brand: z.string().trim().max(60).default(""),
  material: z.enum(["", ...MATERIALS]).default(""),
  pattern: z.enum(PATTERNS).default("Solid"),
  fit: z.enum(FITS).default("Regular"),
  formality: z.number().int().min(1).max(5),
  warmth: z.number().int().min(0).max(3),
  seasons: z.array(z.enum(SEASONS)).max(4).default([]),
  notes: z.string().trim().max(1000).default(""),
  imageId: z.uuid().nullish(),
});
export const itemInput = garmentInput.extend({
  size: z.string().trim().max(20).default(""),
  price: z.number().int("Prices need at most two decimals").min(0, "A price cannot be negative").max(2e9, "That price is too large").nullish(),
  purchasedOn: day.nullish(),
  originalImageId: z.uuid().nullish(),
  priorWears: z.number().int().min(0).max(5000).default(0),
  favourite: z.boolean().default(false),
  status: z.enum(ITEM_STATUS).default("available"),
  taggedBy: z.enum(["you", "claude", "colour"]).default("you"),
});
export type ItemInput = z.infer<typeof itemInput>;

export const imageUrl = (row: { imageId: string | null; stockImage: string | null }) => (row.imageId ? `/api/images/${row.imageId}` : row.stockImage ?? "/blank.svg");

export const loadCloset = cache(async (userId: string): Promise<Garment[]> => {
  const db = await getDb();
  const worn = db.select({ itemId: t.wears.itemId, n: count().as("n"), last: max(t.wears.day).as("last") }).from(t.wears).where(eq(t.wears.userId, userId)).groupBy(t.wears.itemId).as("worn");
  const rows = await db.select({ item: t.items, n: worn.n, last: worn.last }).from(t.items).leftJoin(worn, eq(worn.itemId, t.items.id)).where(eq(t.items.userId, userId)).orderBy(desc(t.items.createdAt), t.items.name);
  return rows.map(({ item: { userId: _u, updatedAt: _d, createdAt, ...item }, n, last }) => ({ ...item, createdAt: createdAt.toISOString(), wears: Number(n ?? 0) + item.priorWears, lastWorn: last ?? null, image: imageUrl(item) }));
});
export const toPiece = (g: Garment): Piece => ({
  id: g.id, name: g.name, subtype: g.subtype, category: g.category, colorName: g.colorName, colorHex: g.colorHex, pattern: g.pattern, fit: g.fit, formality: g.formality,
  warmth: g.warmth, seasons: g.seasons, brand: g.brand, material: g.material, lastWorn: g.lastWorn, wears: g.wears, favourite: g.favourite,
});

const checkSubtype = (v: { subtype: string }) => SUBTYPES[v.subtype].category satisfies (typeof CATEGORIES)[number];
export async function createItem(userId: string, input: ItemInput) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.items).where(eq(t.items.userId, userId));
  if (n >= 2000) throw new AppError(409, "This closet is full at 2,000 pieces.");
  const [row] = await db.insert(t.items).values({ ...input, category: checkSubtype(input), userId, imageId: await ownImage(userId, input.imageId), originalImageId: await ownImage(userId, input.originalImageId) }).returning({ id: t.items.id });
  return row;
}
export async function updateItem(userId: string, id: string, patch: Partial<ItemInput>) {
  const db = await getDb();
  const [before] = await db.select().from(t.items).where(and(eq(t.items.userId, userId), eq(t.items.id, id)));
  if (!before) throw notFound("That piece");
  const values = { ...patch, ...(patch.subtype ? { category: SUBTYPES[patch.subtype].category } : {}), updatedAt: new Date() };
  if (patch.imageId !== undefined) { values.imageId = await ownImage(userId, patch.imageId); if (values.imageId) Object.assign(values, { stockImage: null }); }
  if (patch.originalImageId !== undefined) values.originalImageId = await ownImage(userId, patch.originalImageId);
  await db.update(t.items).set(values).where(and(eq(t.items.userId, userId), eq(t.items.id, id)));
  await sweepImages(userId, 0, [before.imageId, before.originalImageId]);
}
export async function deleteItem(userId: string, id: string) {
  const db = await getDb();
  const inOutfits = await db.select({ id: t.outfitItems.outfitId }).from(t.outfitItems).where(and(eq(t.outfitItems.userId, userId), eq(t.outfitItems.itemId, id)));
  const [gone] = await db.delete(t.items).where(and(eq(t.items.userId, userId), eq(t.items.id, id))).returning();
  if (!gone) throw notFound("That piece");
  await sweepImages(userId, 0, [gone.imageId, gone.originalImageId]);
  // An outfit left with nothing in it is not an outfit.
  for (const { id: outfitId } of inOutfits) {
    const left = await db.select({ x: t.outfitItems.itemId }).from(t.outfitItems).where(eq(t.outfitItems.outfitId, outfitId)).limit(1);
    if (!left.length) await deleteOutfit(userId, outfitId);
  }
}

/** Every item id must be one this user owns. This is the check behind all outfits, plans and suggestions. */
export async function requireOwned(userId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) throw new AppError(422, "Add at least one piece first.");
  const db = await getDb();
  const rows = await db.select({ id: t.items.id, name: t.items.name }).from(t.items).where(and(eq(t.items.userId, userId), inArray(t.items.id, unique)));
  if (rows.length !== unique.length) throw new AppError(422, "One of those pieces is not in your closet any more.");
  return unique;
}

const unit = z.number().min(-0.2).max(1.2);
export const outfitInput = z.object({
  name: z.string().trim().min(1, "Give this outfit a name").max(80),
  notes: z.string().trim().max(2000).default(""),
  occasions: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
  tags: z.array(z.string().trim().min(1).max(24)).max(12).default([]),
  background: z.string().max(20).default("wall"),
  favourite: z.boolean().default(false),
  source: z.enum(["studio", "stylist"]).default("studio"),
  collectionIds: z.array(z.uuid()).max(50).default([]),
  pieces: z.array(z.object({ itemId: z.uuid(), x: unit, y: unit, w: z.number().min(0.03).max(1.5), rotation: z.number().min(-360).max(360), z: z.number().int().min(0).max(500) })).min(1, "Add at least one piece first").max(24),
});
export type OutfitInput = z.infer<typeof outfitInput>;

export const loadLooks = cache(async (userId: string): Promise<Look[]> => {
  const db = await getDb();
  const [rows, pieces, inCollections, worn] = await Promise.all([
    db.select().from(t.outfits).where(eq(t.outfits.userId, userId)).orderBy(desc(t.outfits.createdAt)),
    db.select().from(t.outfitItems).where(eq(t.outfitItems.userId, userId)).orderBy(t.outfitItems.z),
    db.select().from(t.collectionOutfits).where(eq(t.collectionOutfits.userId, userId)),
    db.select({ outfitId: t.calendarEntries.outfitId, n: count(), last: max(t.calendarEntries.day) }).from(t.calendarEntries).where(and(eq(t.calendarEntries.userId, userId), eq(t.calendarEntries.status, "worn"))).groupBy(t.calendarEntries.outfitId),
  ]);
  const group = <T extends { outfitId: string }>(list: T[]) => list.reduce((m, r) => m.set(r.outfitId, [...(m.get(r.outfitId) ?? []), r]), new Map<string, T[]>());
  const byOutfit = group(pieces), cols = group(inCollections), wornBy = new Map(worn.map((w) => [w.outfitId, w]));
  return rows.map(({ userId: _u, updatedAt: _d, createdAt, ...o }) => ({
    ...o, createdAt: createdAt.toISOString(), collectionIds: (cols.get(o.id) ?? []).map((c) => c.collectionId), wornCount: wornBy.get(o.id)?.n ?? 0, lastWorn: wornBy.get(o.id)?.last ?? null,
    pieces: (byOutfit.get(o.id) ?? []).map(({ itemId, x, y, w, rotation, z }) => ({ itemId, x, y, w, rotation, z })),
  }));
});

export async function saveOutfit(userId: string, input: OutfitInput, id?: string) {
  const ids = await requireOwned(userId, input.pieces.map((p) => p.itemId));
  if (ids.length !== input.pieces.length) throw new AppError(422, "The same piece is on the canvas twice.");
  const db = await getDb();
  const { pieces, collectionIds, ...values } = input;
  const cols = collectionIds.length ? await db.select({ id: t.collections.id }).from(t.collections).where(and(eq(t.collections.userId, userId), inArray(t.collections.id, collectionIds))) : [];
  return db.transaction(async (tx) => {
    let outfitId = id;
    if (outfitId) {
      const [hit] = await tx.update(t.outfits).set({ ...values, updatedAt: new Date() }).where(and(eq(t.outfits.userId, userId), eq(t.outfits.id, outfitId))).returning({ id: t.outfits.id });
      if (!hit) throw notFound("That outfit");
      await tx.delete(t.outfitItems).where(eq(t.outfitItems.outfitId, outfitId));
      await tx.delete(t.collectionOutfits).where(eq(t.collectionOutfits.outfitId, outfitId));
      // Plans follow the edited outfit; days already worn keep what was actually worn.
      await tx.update(t.calendarEntries).set({ outfitName: values.name, itemIds: ids }).where(and(eq(t.calendarEntries.outfitId, outfitId), eq(t.calendarEntries.status, "planned")));
    } else [{ id: outfitId }] = await tx.insert(t.outfits).values({ ...values, userId }).returning({ id: t.outfits.id });
    await tx.insert(t.outfitItems).values(pieces.map((p) => ({ ...p, outfitId: outfitId!, userId })));
    if (cols.length) await tx.insert(t.collectionOutfits).values(cols.map((c) => ({ collectionId: c.id, outfitId: outfitId!, userId })));
    return { id: outfitId! };
  });
}
export async function patchOutfit(userId: string, id: string, patch: { favourite?: boolean; collectionIds?: string[] }) {
  const db = await getDb();
  const mine = and(eq(t.outfits.userId, userId), eq(t.outfits.id, id));
  const [hit] = await db.select({ id: t.outfits.id }).from(t.outfits).where(mine);
  if (!hit) throw notFound("That outfit");
  if (patch.favourite !== undefined) await db.update(t.outfits).set({ favourite: patch.favourite }).where(mine);
  if (patch.collectionIds) {
    const cols = patch.collectionIds.length ? await db.select({ id: t.collections.id }).from(t.collections).where(and(eq(t.collections.userId, userId), inArray(t.collections.id, patch.collectionIds))) : [];
    await db.delete(t.collectionOutfits).where(and(eq(t.collectionOutfits.userId, userId), eq(t.collectionOutfits.outfitId, id)));
    if (cols.length) await db.insert(t.collectionOutfits).values(cols.map((c) => ({ collectionId: c.id, outfitId: id, userId })));
  }
}
export async function duplicateOutfit(userId: string, id: string) {
  const look = (await loadLooks(userId)).find((l) => l.id === id);
  if (!look) throw notFound("That outfit");
  return saveOutfit(userId, outfitInput.parse({ ...look, name: `${look.name} copy`.slice(0, 80), favourite: false }));
}
export async function deleteOutfit(userId: string, id: string) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const mine = and(eq(t.calendarEntries.userId, userId), eq(t.calendarEntries.outfitId, id));
    await tx.delete(t.calendarEntries).where(and(mine, eq(t.calendarEntries.status, "planned")));
    await tx.update(t.calendarEntries).set({ outfitId: null }).where(mine);
    const [gone] = await tx.delete(t.outfits).where(and(eq(t.outfits.userId, userId), eq(t.outfits.id, id))).returning({ id: t.outfits.id });
    if (!gone) throw notFound("That outfit");
  });
}
export const loadCollections = cache(async (userId: string) => {
  const db = await getDb();
  return db.select({ id: t.collections.id, name: t.collections.name }).from(t.collections).where(eq(t.collections.userId, userId)).orderBy(t.collections.name);
});

export const loadEntries = cache(async (userId: string): Promise<Entry[]> => {
  const db = await getDb();
  const rows = await db.select().from(t.calendarEntries).where(eq(t.calendarEntries.userId, userId)).orderBy(desc(t.calendarEntries.day), t.calendarEntries.createdAt).limit(1500);
  return rows.map(({ userId: _u, createdAt: _c, ...e }) => e);
});
export const loadProfile = cache(async (userId: string) => {
  const db = await getDb();
  const [row] = await db.select().from(t.profiles).where(eq(t.profiles.userId, userId));
  if (row) return row;
  await db.insert(t.profiles).values({ userId }).onConflictDoNothing();
  return (await db.select().from(t.profiles).where(eq(t.profiles.userId, userId)))[0];
});
