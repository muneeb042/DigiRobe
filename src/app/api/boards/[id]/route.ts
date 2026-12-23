import { body, route, uuid } from "@/server/http";
import { addPin, pinInput, removeBoard } from "@/server/style";
type P = { id: string };
export const POST = route<P>(async ({ req, user, params }) => { await addPin(user.id, uuid(params.id), await body(req, pinInput)); });
export const DELETE = route<P>(async ({ user, params }) => { await removeBoard(user.id, uuid(params.id)); });
