import { signUp, signUpInput } from "@/server/accounts";
import { body, clientIp, publicRoute } from "@/server/http";
import { limit } from "@/server/rate-limit";
export const POST = publicRoute(async ({ req }) => {
  const input = await body(req, signUpInput);
  await limit(`signup:${clientIp(req)}`, 10, 3600);
  await signUp(input);
});
