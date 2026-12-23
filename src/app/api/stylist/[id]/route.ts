import { and, eq } from "drizzle-orm";
import { getDb, t } from "@/server/db";
import { notFound } from "@/server/errors";
import { route, uuid } from "@/server/http";
import { loadMessages } from "@/server/stylist";
type P = { id: string };
export const GET = route<P>(async ({ user, params }) => loadMessages(user.id, uuid(params.id)));
export const DELETE = route<P>(async ({ user, params }) => {
  const gone = await (await getDb()).delete(t.chats).where(and(eq(t.chats.userId, user.id), eq(t.chats.id, uuid(params.id)))).returning({ id: t.chats.id });
  if (!gone.length) throw notFound("That conversation");
});
