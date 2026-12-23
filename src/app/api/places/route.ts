import { AppError } from "@/server/errors";
import { route } from "@/server/http";
import { searchPlaces } from "@/server/weather";
export const GET = route(async ({ req }) => {
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return [];
  try { return await searchPlaces(q); }
  catch { throw new AppError(502, "Place search is not reachable right now. You can type the name and use seasonal estimates."); }
});
