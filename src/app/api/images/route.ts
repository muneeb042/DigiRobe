import { NextResponse } from "next/server";
import { AppError } from "@/server/errors";
import { route } from "@/server/http";
import { saveImage, sweepImages } from "@/server/images";
import { limit } from "@/server/rate-limit";
export const maxDuration = 60;
export const POST = route(async ({ req, user }) => {
  await limit(`upload:${user.id}`, 400, 3600, "That is a lot of photos at once. Please carry on in an hour.");
  if (Number(req.headers.get("content-length") ?? 0) > 13 * 1024 * 1024) throw new AppError(413, "That photo is over 12 MB. Please choose a smaller one.");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw new AppError(422, "Choose a photo to upload.");
  const saved = await saveImage(user.id, Buffer.from(await file.arrayBuffer()), { trim: req.nextUrl.searchParams.get("trim") === "1" });
  await sweepImages(user.id);
  return NextResponse.json(saved, { status: 201 });
});
