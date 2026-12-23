import { Stylist } from "@/components/stylist";
import { requirePageUser } from "@/server/auth";
import { loadChats, styleContext } from "@/server/stylist";
import { today } from "@/server/today";
import { forecast } from "@/server/weather";
export const metadata = { title: "AI stylist" };
export default async function Page() {
  const user = await requirePageUser(), day = await today();
  const [chats, s] = await Promise.all([loadChats(user.id), styleContext(user.id, day)]);
  const weather = (await forecast(s.profile, [day]))[day];
  return <Stylist chats={chats} weather={weather} reactions={s.reactions.map((r) => ({ signature: r.signature, verdict: r.verdict }))} />;
}
