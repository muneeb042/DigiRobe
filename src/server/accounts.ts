import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { z } from "zod";
import { endOtherSessions, hashPassword, pretendToVerify, startSession, verifyPassword } from "./auth";
import { getDb, t } from "./db";
import { AppError } from "./errors";
import { storage } from "./storage";

const email = z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a valid email address"));
const password = z.string().min(10, "Use at least 10 characters").max(200, "Keep it under 200 characters");
export const signUpInput = z.object({ name: z.string().trim().min(1, "Tell us what to call you").max(60), email, password });
export const signInInput = z.object({ email, password: z.string().min(1, "Enter your password").max(200) });
const COMMON = ["password12", "1234567890", "qwertyuiop", "password123", "iloveyou12"];

type Start = (userId: string) => Promise<unknown>;
export async function signUp(input: z.infer<typeof signUpInput>, start: Start = startSession) {
  const weak = COMMON.some((c) => input.password.toLowerCase().startsWith(c)) || new Set(input.password).size < 4 || input.password.toLowerCase() === input.email;
  if (weak) throw new AppError(422, "That password is easy to guess. Try a few unrelated words.", { password: "Too easy to guess" });
  const db = await getDb();
  const [row] = await db.insert(t.users).values({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password) }).onConflictDoNothing().returning({ id: t.users.id });
  if (!row) throw new AppError(409, "That email already has an account. Sign in instead.", { email: "Already registered" });
  await db.insert(t.profiles).values({ userId: row.id });
  return start(row.id);
}
export async function signIn(input: z.infer<typeof signInInput>, start: Start = startSession) {
  const db = await getDb();
  const [user] = await db.select().from(t.users).where(and(eq(t.users.email, input.email), eq(t.users.isDemo, false)));
  const ok = user ? await verifyPassword(input.password, user.passwordHash) : (await pretendToVerify(input.password), false);
  if (!user || !ok) throw new AppError(401, "That email and password do not match an account.");
  return start(user.id);
}
export async function changePassword(userId: string, current: string, next: string) {
  const db = await getDb();
  const [user] = await db.select().from(t.users).where(eq(t.users.id, userId));
  if (!(await verifyPassword(current, user.passwordHash))) throw new AppError(403, "Your current password is not right.", { current: "Not right" });
  await db.update(t.users).set({ passwordHash: await hashPassword(password.parse(next)) }).where(eq(t.users.id, userId));
  await endOtherSessions(userId);
}
export async function deleteAccount(userId: string, pass: string | null) {
  const db = await getDb();
  const [user] = await db.select().from(t.users).where(eq(t.users.id, userId));
  if (!user.isDemo && !(await verifyPassword(pass ?? "", user.passwordHash))) throw new AppError(403, "Your password is not right.", { password: "Not right" });
  await purge(userId);
}
async function purge(userId: string) {
  const db = await getDb();
  const files = await db.select({ key: t.images.storageKey }).from(t.images).where(eq(t.images.userId, userId));
  await db.delete(t.users).where(eq(t.users.id, userId));
  await storage().remove(files.map((f) => f.key));
}
/** Demo wardrobes are thrown away after two days. */
export async function clearOldDemos() {
  const db = await getDb();
  const old = await db.select({ id: t.users.id }).from(t.users).where(and(eq(t.users.isDemo, true), lt(t.users.createdAt, new Date(Date.now() - 2 * 864e5)))).limit(20);
  for (const u of old) await purge(u.id);
}
/** Everything held about one user, as plain data. */
export async function exportAccount(userId: string) {
  const db = await getDb();
  const of = async (table: { userId: typeof t.items.userId }) => db.select().from(table as typeof t.items).where(eq(table.userId, userId));
  const tables = { items: t.items, outfits: t.outfits, outfitItems: t.outfitItems, collections: t.collections, calendar: t.calendarEntries, wears: t.wears, wishlist: t.wishlist, feedback: t.feedback, boards: t.boards, pins: t.pins, chats: t.chats, messages: t.messages, profile: t.profiles, images: t.images };
  const [user] = await db.select({ name: t.users.name, email: t.users.email, createdAt: t.users.createdAt }).from(t.users).where(eq(t.users.id, userId));
  const out: Record<string, unknown> = { exportedAt: new Date().toISOString(), user };
  for (const [k, table] of Object.entries(tables)) out[k] = await of(table as unknown as typeof t.items);
  return out;
}
