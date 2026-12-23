import { body, route, uuid } from "@/server/http";
import { removeWish, updateWish, wishInput } from "@/server/wishlist";
type P = { id: string };
export const PATCH = route<P>(async ({ req, user, params }) => {
  const sent = await req.clone().json();
  const all = await body(req, wishInput.partial());
  await updateWish(user.id, uuid(params.id), Object.fromEntries(Object.entries(all).filter(([k]) => k in sent)));
});
export const DELETE = route<P>(async ({ user, params }) => { await removeWish(user.id, uuid(params.id)); });
