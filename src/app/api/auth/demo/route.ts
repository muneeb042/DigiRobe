import { clearOldDemos } from "@/server/accounts";
import { startSession } from "@/server/auth";
import { createDemo } from "@/server/demo/seed";
import { env } from "@/server/env";
import { AppError } from "@/server/errors";
import { clientIp, publicRoute } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { today } from "@/server/today";
export const maxDuration = 60;
export const POST = publicRoute(async ({ req }) => {
  if (!env.demoOn) throw new AppError(404, "The demo is switched off on this site.");
  await limit(`demo:${clientIp(req)}`, 12, 3600, "You have opened several demos. Please try again in an hour.");
  await limit("demo:all", 200, 3600, "The demo is busy. Please try again in a while.");
  await clearOldDemos();
  await startSession(await createDemo(await today()));
});
