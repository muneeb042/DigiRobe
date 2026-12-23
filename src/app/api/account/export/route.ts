import { exportAccount } from "@/server/accounts";
import { route } from "@/server/http";
export const GET = route(async ({ user }) => new Response(JSON.stringify(await exportAccount(user.id), null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="digirobe-export.json"', "cache-control": "no-store" } }));
