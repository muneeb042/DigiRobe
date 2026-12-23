import { redirect } from "next/navigation";
import { DataProvider } from "@/components/data";
import { Shell } from "@/components/shell";
import { requirePageUser } from "@/server/auth";
import { loadCloset, loadCollections, loadEntries, loadLooks, loadProfile } from "@/server/closet";
import { env } from "@/server/env";
import { today } from "@/server/today";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const [items, looks, collections, profile, entries, day] = await Promise.all([loadCloset(user.id), loadLooks(user.id), loadCollections(user.id), loadProfile(user.id), loadEntries(user.id), today()]);
  if (!profile.onboardedAt) redirect("/welcome");
  return <DataProvider value={{ user: { name: user.name, email: user.email, isDemo: user.isDemo }, items, looks, collections, entries, profile, today: day, services: { claude: !!env.anthropicKey, removeBg: !!env.removeBgKey } }}><Shell>{children}</Shell></DataProvider>;
}
