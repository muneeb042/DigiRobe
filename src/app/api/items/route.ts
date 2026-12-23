import { NextResponse } from "next/server";
import { createItem, itemInput, loadCloset } from "@/server/closet";
import { body, route } from "@/server/http";
export const GET = route(async ({ user }) => loadCloset(user.id));
export const POST = route(async ({ req, user }) => NextResponse.json(await createItem(user.id, await body(req, itemInput)), { status: 201 }));
