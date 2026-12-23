import { NextResponse } from "next/server";
import { body, route } from "@/server/http";
import { addWish, wishInput } from "@/server/wishlist";
export const POST = route(async ({ req, user }) => NextResponse.json(await addWish(user.id, await body(req, wishInput)), { status: 201 }));
