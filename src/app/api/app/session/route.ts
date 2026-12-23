import { z } from "zod";
import { clearOldDemos, signIn, signInInput, signUp, signUpInput } from "@/server/accounts";
import { startAppSession } from "@/server/auth";
import { createDemo } from "@/server/demo/seed";
import { env } from "@/server/env";
import { AppError } from "@/server/errors";
import { appRoute, body, clientIp } from "@/server/http";
import { clearLimit, limit } from "@/server/rate-limit";
import { today } from "@/server/today";
export const maxDuration = 60;
const SLOW = "Too many tries. Please wait fifteen minutes and try again.";
const input = z.discriminatedUnion("mode", [signInInput.extend({ mode: z.literal("signin") }), signUpInput.extend({ mode: z.literal("signup") }), z.object({ mode: z.literal("demo") })]);

/** Sign in, sign up or open a sample wardrobe from the iPhone app. Same checks and limits as the website's own routes. */
export const POST = appRoute(async ({ req }) => {
  const p = await body(req, input), ip = clientIp(req);
  if (p.mode === "signin") {
    await limit(`signin:${ip}`, 40, 900, SLOW);
    await limit(`signin:${p.email}`, 8, 900, SLOW);
    const token = await signIn(p, startAppSession);
    await clearLimit(`signin:${p.email}`);
    return { token };
  }
  if (p.mode === "signup") {
    await limit(`signup:${ip}`, 10, 3600);
    return { token: await signUp(p, startAppSession) };
  }
  if (!env.demoOn) throw new AppError(404, "The sample wardrobe is switched off just now.");
  await limit(`demo:${ip}`, 12, 3600, "You have opened several sample wardrobes. Please try again in an hour.");
  await limit("demo:all", 200, 3600, "The sample wardrobe is busy. Please try again in a while.");
  await clearOldDemos();
  return { token: await startAppSession(await createDemo(await today())) };
});
