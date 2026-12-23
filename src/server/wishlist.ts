import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { SUBTYPES } from "@/lib/domain";
import { evaluate, type Verdict } from "@/lib/styling/shopping";
import type { Piece } from "@/lib/types";
import { garmentInput, imageUrl } from "./closet";
import { getDb, t } from "./db";
import type { Wish } from "./db/schema";
import { notFound } from "./errors";
import { ownImage, sweepImages } from "./images";
import { styleContext } from "./stylist";

export const wishInput = garmentInput.extend({
  price: z.number().int().min(0).max(2e9, "That price is too large").nullish(),
  url: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Links start with http:// or https://" }).max(1000)]).default(""),
});
export type WishView = Omit<Wish, "userId" | "createdAt"> & { image: string; result: Verdict };
const piece = (w: Omit<Wish, "userId" | "createdAt">): Piece => ({ ...w, lastWorn: null, wears: 0, favourite: false });

export async function loadWishes(userId: string, today: string): Promise<WishView[]> {
  const db = await getDb();
  const rows = await db.select().from(t.wishlist).where(eq(t.wishlist.userId, userId)).orderBy(desc(t.wishlist.createdAt));
  const s = await styleContext(userId, today);
  const owned = s.pieces.filter((_, i) => s.closet[i].status !== "archived");
  return rows.map(({ userId: _u, createdAt: _c, ...w }) => ({ ...w, image: imageUrl(w), result: evaluate(piece(w), owned.filter((p) => p.id !== w.purchasedItemId), s.ctx, w.price) }));
}
export async function addWish(userId: string, input: z.infer<typeof wishInput>) {
  const db = await getDb();
  const [row] = await db.insert(t.wishlist).values({ ...input, userId, category: SUBTYPES[input.subtype].category, imageId: await ownImage(userId, input.imageId) }).returning({ id: t.wishlist.id });
  return row;
}
const mine = (userId: string, id: string) => and(eq(t.wishlist.userId, userId), eq(t.wishlist.id, id));
export async function updateWish(userId: string, id: string, patch: Partial<z.infer<typeof wishInput>>) {
  const db = await getDb();
  const [before] = await db.select().from(t.wishlist).where(mine(userId, id));
  if (!before) throw notFound("That wish");
  const imageId = patch.imageId !== undefined ? await ownImage(userId, patch.imageId) : before.imageId;
  await db.update(t.wishlist).set({ ...patch, imageId, ...(imageId ? { stockImage: null } : {}), ...(patch.subtype ? { category: SUBTYPES[patch.subtype].category } : {}) }).where(mine(userId, id));
  await sweepImages(userId, 0, [before.imageId]);
}
export async function removeWish(userId: string, id: string) {
  const db = await getDb();
  const [gone] = await db.delete(t.wishlist).where(mine(userId, id)).returning();
  if (!gone) throw notFound("That wish");
  await sweepImages(userId, 0, [gone.imageId]);
}
/** Marks a wish as bought and moves it into the closet with its price and photo. */
export async function buyWish(userId: string, id: string, input: { price?: number | null; day: string; size: string }) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [w] = await tx.select().from(t.wishlist).where(and(mine(userId, id), eq(t.wishlist.status, "wanted")));
    if (!w) throw notFound("That wish");
    const { id: _i, createdAt: _c, status: _s, url: _u, purchasedItemId: _p, purchasedOn: _o, price, ...garment } = w;
    const paid = input.price ?? price;
    const [item] = await tx.insert(t.items).values({ ...garment, price: paid, purchasedOn: input.day, size: input.size }).returning({ id: t.items.id });
    await tx.update(t.wishlist).set({ status: "purchased", purchasedItemId: item.id, purchasedOn: input.day, price: paid }).where(mine(userId, id));
    return { itemId: item.id };
  });
}
