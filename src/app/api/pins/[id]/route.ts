import { route, uuid } from "@/server/http";
import { removePin } from "@/server/style";
export const DELETE = route<{ id: string }>(async ({ user, params }) => { await removePin(user.id, uuid(params.id)); });
