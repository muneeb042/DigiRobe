import { and, eq } from "drizzle-orm";
import { getDb, t } from "@/server/db";
import { notFound } from "@/server/errors";
import { route, uuid } from "@/server/http";
export const DELETE = route<{ id: string }>(async ({ user, params }) => {
  const gone = await (await getDb()).delete(t.collections).where(and(eq(t.collections.userId, user.id), eq(t.collections.id, uuid(params.id)))).returning({ id: t.collections.id });
  if (!gone.length) throw notFound("That collection");
});
