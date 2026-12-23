import { z } from "zod";
import { deleteOutfit, outfitInput, patchOutfit, saveOutfit } from "@/server/closet";
import { body, route, uuid } from "@/server/http";
type P = { id: string };
export const PUT = route<P>(async ({ req, user, params }) => saveOutfit(user.id, await body(req, outfitInput), uuid(params.id)));
export const PATCH = route<P>(async ({ req, user, params }) => { await patchOutfit(user.id, uuid(params.id), await body(req, z.object({ favourite: z.boolean().optional(), collectionIds: z.array(z.uuid()).max(50).optional() }))); });
export const DELETE = route<P>(async ({ user, params }) => { await deleteOutfit(user.id, uuid(params.id)); });
