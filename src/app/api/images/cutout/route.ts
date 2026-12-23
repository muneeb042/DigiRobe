import { AppError } from "@/server/errors";
import { route } from "@/server/http";
import { limit } from "@/server/rate-limit";
import { removeBackground } from "@/server/tagging";
export const maxDuration = 60;
/** 204 means no service is configured or it failed, and the browser should do the work itself. */
export const POST = route(async ({ req, user }) => {
  await limit(`cutout:${user.id}`, 100, 86400);
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size > 12e6) throw new AppError(422, "Choose a photo to upload.");
  const out = await removeBackground(Buffer.from(await file.arrayBuffer()));
  return out ? new Response(new Uint8Array(out), { headers: { "content-type": "image/png" } }) : new Response(null, { status: 204 });
});
