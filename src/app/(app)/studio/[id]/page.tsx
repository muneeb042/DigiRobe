import { notFound } from "next/navigation";
import { Studio } from "@/components/studio";
import { requirePageUser } from "@/server/auth";
import { loadLooks } from "@/server/closet";
export const metadata = { title: "Outfit canvas" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requirePageUser()]);
  const look = id === "new" ? null : (await loadLooks(user.id)).find((l) => l.id === id);
  if (look === undefined) notFound();
  return <Studio key={id} look={look} />;
}
