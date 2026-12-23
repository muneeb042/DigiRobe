import { duplicateOutfit } from "@/server/closet";
import { route, uuid } from "@/server/http";
export const POST = route<{ id: string }>(async ({ user, params }) => duplicateOutfit(user.id, uuid(params.id)));
