import { z } from "zod";
import { body, route } from "@/server/http";
import { swapOptions } from "@/server/stylist";
import { today } from "@/server/today";
export const POST = route(async ({ req, user }) => ({ options: await swapOptions(user.id, { ...(await body(req, z.object({ itemIds: z.array(z.uuid()).min(1).max(24), replaceId: z.uuid() }))), today: await today() }) }));
