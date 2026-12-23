import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { COLOR_NAMES } from "@/lib/color";
import { AESTHETICS, CURRENCIES, FITS, OCCASIONS } from "@/lib/domain";
import { getDb, t } from "./db";
import { notFound } from "./errors";
import { ownImage, sweepImages } from "./images";
import { loadProfile } from "./closet";

const some = <T extends readonly string[]>(list: T, max: number) => z.array(z.enum(list as unknown as [string, ...string[]])).max(max);
export const profileInput = z.object({
  aesthetics: some(AESTHETICS.map((a) => a.name), 10), lovedColors: some(COLOR_NAMES, 22), avoidedColors: some(COLOR_NAMES, 22), fits: some(FITS, 6), occasions: some(OCCASIONS, 12),
  about: z.string().trim().max(600), formality: z.number().min(1).max(5).nullable(), repeatDays: z.number().int().min(0).max(60),
  currency: z.enum(CURRENCIES), units: z.enum(["C", "F"]),
  place: z.string().trim().max(120).nullable(), latitude: z.number().min(-90).max(90).nullable(), longitude: z.number().min(-180).max(180).nullable(), onboarded: z.boolean(), aiConsent: z.boolean(),
}).partial();

export async function updateProfile(userId: string, { onboarded, ...patch }: z.infer<typeof profileInput>) {
  await loadProfile(userId);
  const db = await getDb();
  const values = { ...patch, ...(onboarded ? { onboardedAt: new Date() } : {}) };
  if (patch.lovedColors && patch.avoidedColors) values.avoidedColors = patch.avoidedColors.filter((c) => !patch.lovedColors!.includes(c));
  if (Object.keys(values).length) await db.update(t.profiles).set(values).where(eq(t.profiles.userId, userId));
}

export type Board = { id: string; name: string; pins: { id: string; image: string | null; colorHex: string | null; note: string }[] };
export async function loadBoards(userId: string): Promise<Board[]> {
  const db = await getDb();
  const [boards, pins] = await Promise.all([
    db.select().from(t.boards).where(eq(t.boards.userId, userId)).orderBy(asc(t.boards.createdAt)),
    db.select().from(t.pins).where(eq(t.pins.userId, userId)).orderBy(asc(t.pins.createdAt)),
  ]);
  return boards.map((b) => ({ id: b.id, name: b.name, pins: pins.filter((p) => p.boardId === b.id).map((p) => ({ id: p.id, image: p.imageId ? `/api/images/${p.imageId}` : p.stockImage, colorHex: p.colorHex, note: p.note })) }));
}
export const pinInput = z.object({ imageId: z.uuid().nullish(), colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullish(), note: z.string().trim().max(200).default("") }).refine((p) => p.imageId || p.colorHex || p.note, "Add a photo, a colour or a note");
export async function addPin(userId: string, boardId: string, input: z.infer<typeof pinInput>) {
  const db = await getDb();
  const [b] = await db.select({ id: t.boards.id }).from(t.boards).where(and(eq(t.boards.userId, userId), eq(t.boards.id, boardId)));
  if (!b) throw notFound("That board");
  await db.insert(t.pins).values({ ...input, imageId: await ownImage(userId, input.imageId), userId, boardId });
}
export async function removePin(userId: string, id: string) {
  const db = await getDb();
  const [gone] = await db.delete(t.pins).where(and(eq(t.pins.userId, userId), eq(t.pins.id, id))).returning();
  if (!gone) throw notFound("That pin");
  await sweepImages(userId, 0, [gone.imageId]);
}
export async function removeBoard(userId: string, id: string) {
  const db = await getDb();
  const pins = await db.select({ imageId: t.pins.imageId }).from(t.pins).where(and(eq(t.pins.userId, userId), eq(t.pins.boardId, id)));
  const [gone] = await db.delete(t.boards).where(and(eq(t.boards.userId, userId), eq(t.boards.id, id))).returning({ id: t.boards.id });
  if (!gone) throw notFound("That board");
  await sweepImages(userId, 0, pins.map((p) => p.imageId));
}
