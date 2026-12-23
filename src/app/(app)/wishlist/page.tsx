import { Wishlist } from "@/components/wishlist";
import { findDuplicates, findGaps } from "@/lib/styling/shopping";
import { requirePageUser } from "@/server/auth";
import { styleContext } from "@/server/stylist";
import { today } from "@/server/today";
import { loadWishes } from "@/server/wishlist";
export const metadata = { title: "Wishlist" };
export default async function Page() {
  const user = await requirePageUser(), day = await today();
  const [wishes, s] = await Promise.all([loadWishes(user.id, day), styleContext(user.id, day)]);
  const owned = s.pieces.filter((_, i) => s.closet[i].status !== "archived");
  return <Wishlist wishes={wishes} gaps={findGaps(owned)} duplicates={findDuplicates(owned).map((g) => g.map((p) => p.id))} />;
}
