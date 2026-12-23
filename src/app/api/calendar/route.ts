import { NextResponse } from "next/server";
import { z } from "zod";
import { entryInput, planOutfit } from "@/server/calendar";
import { body, route } from "@/server/http";
import { today } from "@/server/today";
export const POST = route(async ({ req, user }) => {
  const { worn, ...input } = await body(req, entryInput.extend({ worn: z.boolean().default(false) }));
  return NextResponse.json(await planOutfit(user.id, input, await today(), worn), { status: 201 });
});
