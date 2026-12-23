import { body, route } from "@/server/http";
import { profileInput, updateProfile } from "@/server/style";
export const PATCH = route(async ({ req, user }) => { await updateProfile(user.id, await body(req, profileInput)); });
