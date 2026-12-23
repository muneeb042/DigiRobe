import { z } from "zod";
import { body, route } from "@/server/http";
import { react } from "@/server/stylist";
export const POST = route(async ({ req, user }) => {
  await react(user.id, await body(req, z.object({ itemIds: z.array(z.uuid()).min(1).max(24), verdict: z.union([z.literal(1), z.literal(-1), z.literal(0)]), reason: z.enum(["", "colours", "shapes", "occasion", "repeat"]).default("") })));
});
export const DELETE = route(async ({ user }) => {
  const { eq } = await import("drizzle-orm");
  const { getDb, t } = await import("@/server/db");
  await (await getDb()).delete(t.feedback).where(eq(t.feedback.userId, user.id));
});
