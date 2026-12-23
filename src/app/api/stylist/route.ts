import { z } from "zod";
import { body, route } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { chat } from "@/server/stylist";
import { today } from "@/server/today";
export const maxDuration = 90;
export const POST = route(async ({ req, user }) => {
  const input = await body(req, z.object({ chatId: z.uuid().optional(), text: z.string().trim().min(1, "Type a question first").max(1000, "Keep it under 1,000 characters") }));
  await limit(`stylist:${user.id}`, user.isDemo ? 40 : 200, 86400, "That is all the styling for today. Your closet and outfits still work as usual.");
  return chat(user.id, { ...input, today: await today() });
});
