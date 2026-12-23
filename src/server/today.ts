import "server-only";
import { cookies } from "next/headers";
import { todayIn } from "@/lib/dates";
/** Today in the visitor's own time zone, which the browser reports in a cookie. */
export async function today() {
  return todayIn(decodeURIComponent((await cookies()).get("tz")?.value ?? "") || "Asia/Kolkata");
}
