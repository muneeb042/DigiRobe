import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, t } from "@/server/db";
import { body, route } from "@/server/http";
export const POST = route(async ({ req, user }) => {
  const { name } = await body(req, z.object({ name: z.string().trim().min(1, "Name the board").max(40) }));
  const [row] = await (await getDb()).insert(t.boards).values({ userId: user.id, name }).returning({ id: t.boards.id });
  return NextResponse.json(row, { status: 201 });
});
