/**
 * A narrow door to the private "wardrobe" bucket, for hosts that should not hold
 * the project's service key. It stores, returns and deletes images by key, only
 * for callers that know the gateway secret (the DigiRobe server). Only the SHA-256
 * of that long random secret lives here, in config.ts. The app itself
 * decides who may see which image before it ever calls this.
 */
import { SECRET_SHA256 } from "./config.ts";

const KEY = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;
const BUCKET = "wardrobe";
const env = (k: string) => Deno.env.get(k) ?? "";
async function allowed(req: Request) {
  const given = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(req.headers.get("x-gateway-secret") ?? "")));
  const hex = Array.from(given, (b) => b.toString(16).padStart(2, "0")).join("");
  if (SECRET_SHA256.length !== 64) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= hex.charCodeAt(i) ^ SECRET_SHA256.charCodeAt(i);
  return diff === 0;
}
const store = (path: string, init: RequestInit = {}) =>
  fetch(`${env("SUPABASE_URL")}/storage/v1/${path}`, { ...init, headers: { authorization: `Bearer ${env("SUPABASE_SERVICE_ROLE_KEY")}`, apikey: env("SUPABASE_SERVICE_ROLE_KEY"), ...init.headers } });

Deno.serve(async (req) => {
  if (!(await allowed(req))) return new Response("Not allowed", { status: 401 });
  if (req.method === "DELETE") {
    const { keys } = await req.json().catch(() => ({ keys: null }));
    if (!Array.isArray(keys) || keys.length > 1000 || !keys.every((k) => typeof k === "string" && KEY.test(k))) return new Response("Bad keys", { status: 400 });
    const r = await store(`object/${BUCKET}`, { method: "DELETE", body: JSON.stringify({ prefixes: keys }), headers: { "content-type": "application/json" } });
    return new Response(null, { status: r.ok ? 204 : 502 });
  }
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!KEY.test(key)) return new Response("Bad key", { status: 400 });
  if (req.method === "PUT") {
    const r = await store(`object/${BUCKET}/${key}`, { method: "POST", body: await req.arrayBuffer(), headers: { "content-type": "image/webp", "x-upsert": "true" } });
    return new Response(null, { status: r.ok ? 204 : 502 });
  }
  if (req.method === "GET") {
    const r = await store(`object/authenticated/${BUCKET}/${key}`);
    if (!r.ok) return new Response("Not found", { status: 404 });
    return new Response(r.body, { headers: { "content-type": "image/webp", "cache-control": "private, no-store" } });
  }
  return new Response("Method not allowed", { status: 405 });
});
