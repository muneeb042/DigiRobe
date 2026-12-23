import "server-only";
import { sql } from "drizzle-orm";
import { getDb, t } from "./db";
import { AppError } from "./errors";

/** Fixed-window limiter kept in the database, so it holds across server instances. */
export async function limit(key: string, max: number, seconds: number, message = "That is a lot of requests. Please wait a little and try again.") {
  const db = await getDb();
  const resetAt = new Date(Date.now() + seconds * 1000).toISOString();
  const [row] = await db
    .insert(t.rateLimits)
    .values({ key, count: 1, resetAt: new Date(resetAt) })
    .onConflictDoUpdate({
      target: t.rateLimits.key,
      set: {
        count: sql`case when ${t.rateLimits.resetAt} < now() then 1 else ${t.rateLimits.count} + 1 end`,
        resetAt: sql`case when ${t.rateLimits.resetAt} < now() then ${resetAt}::timestamptz else ${t.rateLimits.resetAt} end`,
      },
    })
    .returning();
  if (row.count > max) throw new AppError(429, message);
}
export async function clearLimit(key: string) {
  const db = await getDb();
  await db.delete(t.rateLimits).where(sql`${t.rateLimits.key} = ${key}`);
}
