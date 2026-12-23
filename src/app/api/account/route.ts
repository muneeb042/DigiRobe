import { eq } from "drizzle-orm";
import { z } from "zod";
import { changePassword, deleteAccount } from "@/server/accounts";
import { endSession } from "@/server/auth";
import { getDb, t } from "@/server/db";
import { AppError } from "@/server/errors";
import { body, route } from "@/server/http";
import { limit } from "@/server/rate-limit";
const patch = z.object({ name: z.string().trim().min(1, "Enter a name").max(60).optional(), current: z.string().max(200).optional(), next: z.string().max(200).optional() });
export const PATCH = route(async ({ req, user }) => {
  const p = await body(req, patch);
  if (p.name) await (await getDb()).update(t.users).set({ name: p.name }).where(eq(t.users.id, user.id));
  if (p.next) {
    if (user.isDemo) throw new AppError(403, "The demo has no password to change.");
    await limit(`password:${user.id}`, 8, 900);
    await changePassword(user.id, p.current ?? "", p.next);
  }
});
export const DELETE = route(async ({ req, user }) => {
  const { password } = await body(req, z.object({ password: z.string().max(200).nullable() }));
  await limit(`password:${user.id}`, 8, 900);
  await deleteAccount(user.id, password);
  await endSession();
});
