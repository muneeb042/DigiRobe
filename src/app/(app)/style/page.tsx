import { MyStyle } from "@/components/my-style";
import { requirePageUser } from "@/server/auth";
import { loadBoards } from "@/server/style";
import { styleContext } from "@/server/stylist";
import { today } from "@/server/today";
export const metadata = { title: "My style" };
export default async function Page() {
  const user = await requirePageUser(), day = await today();
  const [boards, s] = await Promise.all([loadBoards(user.id), styleContext(user.id, day)]);
  const top = (m: Record<string, number>, sign: 1 | -1) => Object.entries(m).filter(([, v]) => v * sign > 0.12).sort((a, b) => (b[1] - a[1]) * sign).slice(0, 5).map(([k]) => k);
  const { taste } = s.ctx;
  return <MyStyle boards={boards} learned={{ likes: s.reactions.filter((r) => r.verdict > 0).length, dislikes: s.reactions.filter((r) => r.verdict < 0).length, colors: top(taste.colors, 1), notColors: top(taste.colors, -1), types: top(taste.subtypes, 1), notTypes: top(taste.subtypes, -1), formality: s.formality }} />;
}
