import "server-only";
import { cookies, headers } from "next/headers";
import { todayIn } from "@/lib/dates";
/** Today in the visitor's own time zone, which the browser reports in a cookie and the app in a header. */
export async function today() {
  const zone = (await headers()).get("x-timezone");
  return todayIn(zone || decodeURIComponent((await cookies()).get("tz")?.value ?? "") || "Asia/Kolkata");
}
