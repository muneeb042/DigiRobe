import { and, eq, gte } from "drizzle-orm";
import { Analytics } from "@/components/analytics";
import { addDays } from "@/lib/dates";
import { requirePageUser } from "@/server/auth";
import { getDb, t } from "@/server/db";
import { today } from "@/server/today";
export const metadata = { title: "Analytics" };
export default async function Page() {
  const user = await requirePageUser(), day = await today(), db = await getDb();
  const rows = await db.select({ day: t.wears.day }).from(t.wears).where(and(eq(t.wears.userId, user.id), gte(t.wears.day, addDays(day, -100))));
  return <Analytics days={rows.map((r) => r.day)} />;
}
