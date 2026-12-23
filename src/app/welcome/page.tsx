import { redirect } from "next/navigation";
import { Welcome } from "@/components/welcome";
import { requirePageUser } from "@/server/auth";
import { loadProfile } from "@/server/closet";
export const metadata = { title: "Welcome" };
export default async function Page() {
  const user = await requirePageUser();
  if ((await loadProfile(user.id)).onboardedAt) redirect("/dashboard");
  return <Welcome name={user.name} />;
}
