import { z } from "zod";
import { toggleWear } from "@/server/calendar";
import { dayInput } from "@/server/closet";
import { body, route, uuid } from "@/server/http";
import { today } from "@/server/today";
export const POST = route<{ id: string }>(async ({ req, user, params }) => {
  const { day, on } = await body(req, z.object({ day: dayInput, on: z.boolean() }));
  await toggleWear(user.id, uuid(params.id), day, on, await today());
});
