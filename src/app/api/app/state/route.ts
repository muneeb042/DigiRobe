import { appState } from "@/server/app-state";
import { route } from "@/server/http";
import { today } from "@/server/today";
export const maxDuration = 60;
export const GET = route(async ({ user }) => Response.json(await appState(user, await today()), { headers: { "cache-control": "no-store" } }));
