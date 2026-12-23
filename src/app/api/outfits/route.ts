import { NextResponse } from "next/server";
import { loadLooks, outfitInput, saveOutfit } from "@/server/closet";
import { body, route } from "@/server/http";
export const GET = route(async ({ user }) => loadLooks(user.id));
export const POST = route(async ({ req, user }) => NextResponse.json(await saveOutfit(user.id, await body(req, outfitInput)), { status: 201 }));
