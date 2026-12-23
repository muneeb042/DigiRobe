import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, t } from "@/server/db";
import { body, route } from "@/server/http";
export const POST = route(async ({ req, user }) => {
  const { name } = await body(req, z.object({ name: z.string().trim().min(1, "Name the collection").max(40) }));
  const [row] = await (await getDb()).insert(t.collections).values({ userId: user.id, name }).returning({ id: t.collections.id, name: t.collections.name });
  return NextResponse.json(row, { status: 201 });
});
