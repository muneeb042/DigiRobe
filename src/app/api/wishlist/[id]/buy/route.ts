import { z } from "zod";
import { dayInput } from "@/server/closet";
import { body, route, uuid } from "@/server/http";
import { buyWish } from "@/server/wishlist";
export const POST = route<{ id: string }>(async ({ req, user, params }) => buyWish(user.id, uuid(params.id), await body(req, z.object({ price: z.number().int().min(0).max(1e11).nullish(), day: dayInput, size: z.string().trim().max(20).default("") }))));
