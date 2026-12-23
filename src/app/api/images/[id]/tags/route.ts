import { route, uuid } from "@/server/http";
import { loadProfile } from "@/server/closet";
import { readImage } from "@/server/images";
import { limit } from "@/server/rate-limit";
import { mayUseModel } from "@/server/stylist";
import { tagImage } from "@/server/tagging";
export const maxDuration = 60;
export const POST = route<{ id: string }>(async ({ user, params }) => {
  await limit(`tags:${user.id}`, user.isDemo ? 15 : 200, 86400, "You have tagged a lot of photos today. You can still fill in the details yourself.");
  return tagImage((await readImage(user.id, uuid(params.id))).data, await mayUseModel(await loadProfile(user.id)));
});
