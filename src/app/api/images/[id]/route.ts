import { route, uuid } from "@/server/http";
import { readImage } from "@/server/images";
export const GET = route<{ id: string }>(async ({ user, params }) => {
  const { data, type } = await readImage(user.id, uuid(params.id));
  return new Response(new Uint8Array(data), { headers: { "content-type": type, "cache-control": "private, max-age=31536000, immutable", vary: "Cookie", "content-security-policy": "default-src 'none'" } });
});
