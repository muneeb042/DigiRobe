import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb, t } from "./db";
import { AppError } from "./errors";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const COOKIE = "digirobe_session";
const DAYS = 30;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await scrypt(password.normalize("NFKC"), salt, 32, PARAMS)).toString("base64")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [kind, salt, hash] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  return timingSafeEqual(expected, await scrypt(password.normalize("NFKC"), Buffer.from(salt, "base64"), expected.length, PARAMS));
}
let decoy: Promise<string> | undefined;
/** Spends the same time as a real check, so sign-in does not reveal which emails exist. */
export const pretendToVerify = async (password: string) => void (await verifyPassword(password, await (decoy ??= hashPassword("decoy-password"))));

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.delete(t.sessions).where(lt(t.sessions.expiresAt, new Date()));
  await db.insert(t.sessions).values({ id: digest(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(t.sessions).where(eq(t.sessions.id, digest(token)));
  jar.delete(COOKIE);
}
/** Signs out everywhere else, after a password change. */
export async function endOtherSessions(userId: string) {
  const db = await getDb();
  await db.delete(t.sessions).where(eq(t.sessions.userId, userId));
  await startSession(userId);
}

export type SessionUser = { id: string; name: string; email: string; isDemo: boolean };
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: t.users.id, name: t.users.name, email: t.users.email, isDemo: t.users.isDemo })
    .from(t.sessions)
    .innerJoin(t.users, eq(t.users.id, t.sessions.userId))
    .where(and(eq(t.sessions.id, digest(token)), gt(t.sessions.expiresAt, new Date())));
  return row ?? null;
});
/** For pages: sends visitors without a session to sign in. */
export async function requirePageUser() {
  return (await currentUser()) ?? redirect("/signin");
}
/** For the API: a 401 instead of a redirect. */
export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new AppError(401, "Please sign in to continue.");
  return user;
}
