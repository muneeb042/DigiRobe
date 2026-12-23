import { deleteItem, itemInput, updateItem } from "@/server/closet";
import { body, route, uuid } from "@/server/http";
type P = { id: string };
export const PATCH = route<P>(async ({ req, user, params }) => {
  const sent = await req.clone().json();
  const all = await body(req, itemInput.partial());
  // Keep only what was sent, so schema defaults never overwrite stored values.
  await updateItem(user.id, uuid(params.id), Object.fromEntries(Object.entries(all).filter(([k]) => k in sent)));
});
export const DELETE = route<P>(async ({ user, params }) => { await deleteItem(user.id, uuid(params.id)); });
