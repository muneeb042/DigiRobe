import { entryPatch, patchEntry, removeEntry } from "@/server/calendar";
import { body, route, uuid } from "@/server/http";
import { today } from "@/server/today";
type P = { id: string };
export const PATCH = route<P>(async ({ req, user, params }) => { await patchEntry(user.id, uuid(params.id), await body(req, entryPatch), await today()); });
export const DELETE = route<P>(async ({ user, params }) => { await removeEntry(user.id, uuid(params.id)); });
