import { signIn, signInInput } from "@/server/accounts";
import { body, clientIp, publicRoute } from "@/server/http";
import { clearLimit, limit } from "@/server/rate-limit";
const SLOW = "Too many tries. Please wait fifteen minutes and try again.";
export const POST = publicRoute(async ({ req }) => {
  const input = await body(req, signInInput);
  await limit(`signin:${clientIp(req)}`, 40, 900, SLOW);
  await limit(`signin:${input.email}`, 8, 900, SLOW);
  await signIn(input);
  await clearLimit(`signin:${input.email}`);
});
