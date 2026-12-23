import { CalendarView } from "@/components/calendar-view";
import { addDays, monthGrid } from "@/lib/dates";
import { requirePageUser } from "@/server/auth";
import { loadProfile } from "@/server/closet";
import { today } from "@/server/today";
import { forecast } from "@/server/weather";
export const metadata = { title: "Calendar" };
export default async function Page() {
  const user = await requirePageUser(), day = await today();
  const profile = await loadProfile(user.id);
  const days = [...new Set([...monthGrid(day), ...Array.from({ length: 16 }, (_, i) => addDays(day, i))])];
  return <CalendarView weather={await forecast(profile, days)} />;
}
