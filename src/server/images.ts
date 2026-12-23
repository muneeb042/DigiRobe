import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, lt, notExists, or, sql } from "drizzle-orm";
import sharp, { type OutputInfo } from "sharp";
import { getDb, t } from "./db";
import { AppError, notFound } from "./errors";
import { storage } from "./storage";

const MAX_BYTES = 12 * 1024 * 1024;
const MAX_IMAGES = 3000;

/**
 * Stores an upload for one user. The bytes are always decoded and written again,
 * which proves the file is an image, drops location data and caps its size.
 */
export async function saveImage(userId: string, input: Buffer, opts: { trim?: boolean } = {}) {
  if (!input.length) throw new AppError(422, "That file is empty.");
  if (input.length > MAX_BYTES) throw new AppError(413, "That photo is over 12 MB. Please choose a smaller one.");
  const db = await getDb();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.images).where(eq(t.images.userId, userId));
  if (n >= MAX_IMAGES) throw new AppError(409, "This wardrobe has reached its photo limit.");
  let out: { data: Buffer; info: OutputInfo };
  try {
    let img = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" }).rotate();
    const meta = await img.metadata();
    if (!["jpeg", "png", "webp", "avif", "heif", "gif"].includes(meta.format ?? "")) throw new Error("format");
    if (opts.trim && meta.hasAlpha) img = sharp(await img.png().toBuffer()).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 });
    out = await img.resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 92 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new AppError(415, "That file could not be read as a photo. JPG, PNG and WebP work best.");
  }
  const id = randomUUID();
  const storageKey = `${userId}/${id}.webp`;
  await storage().put(storageKey, out.data, "image/webp");
  await db.insert(t.images).values({ id, userId, storageKey, contentType: "image/webp", bytes: out.data.length, width: out.info.width, height: out.info.height });
  return { id, width: out.info.width, height: out.info.height };
}

export async function readImage(userId: string, id: string) {
  const db = await getDb();
  const [row] = await db.select().from(t.images).where(and(eq(t.images.userId, userId), eq(t.images.id, id)));
  const data = row && (await storage().get(row.storageKey));
  if (!data) throw notFound("That photo");
  return { data, type: row.contentType };
}

/** Confirms an image id sent by the browser belongs to this user. */
export async function ownImage(userId: string, id: string | null | undefined) {
  if (!id) return null;
  const db = await getDb();
  const [row] = await db.select({ id: t.images.id }).from(t.images).where(and(eq(t.images.userId, userId), eq(t.images.id, id)));
  if (!row) throw new AppError(422, "That photo is no longer available. Please add it again.");
  return row.id;
}

/** Deletes this user's photos that nothing points at. `graceHours` leaves room for uploads still being reviewed. */
export async function sweepImages(userId: string, graceHours = 24, only?: (string | null)[]) {
  const ids = only?.filter((x): x is string => !!x);
  if (only && !ids?.length) return;
  const db = await getDb();
  const used = (table: typeof t.items | typeof t.wishlist | typeof t.pins) => notExists(db.select({ x: sql`1` }).from(table).where(eq(table.imageId, t.images.id)));
  const gone = await db.delete(t.images).where(and(
    eq(t.images.userId, userId),
    ids ? inArray(t.images.id, ids) : lt(t.images.createdAt, new Date(Date.now() - graceHours * 36e5)),
    notExists(db.select({ x: sql`1` }).from(t.items).where(or(eq(t.items.imageId, t.images.id), eq(t.items.originalImageId, t.images.id)))),
    used(t.wishlist), used(t.pins),
  )).returning({ key: t.images.storageKey });
  await storage().remove(gone.map((g) => g.key));
}
