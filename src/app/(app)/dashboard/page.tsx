import { Dashboard } from "@/components/dashboard";
import { addDays } from "@/lib/dates";
import { requirePageUser } from "@/server/auth";
import { loadProfile } from "@/server/closet";
import { outfitForDay } from "@/server/stylist";
import { today } from "@/server/today";
import { forecast } from "@/server/weather";
export const metadata = { title: "Dashboard" };
export default async function Page() {
  const user = await requirePageUser(), day = await today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i));
  const weather = await forecast(await loadProfile(user.id), days);
  const ideas = await outfitForDay(user.id, day, day, weather[day], 3);
  return <Dashboard weather={weather} ideas={ideas.map((i) => ({ title: i.title, itemIds: i.itemIds, why: i.why, occasion: "Everyday" }))} />;
}
