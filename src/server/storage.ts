import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

/** Where image bytes live. Files are private: they are only ever served by /api/images, which checks the owner. */
export interface Storage {
  put(key: string, data: Buffer, type: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  remove(keys: string[]): Promise<void>;
}

const disk: Storage = (() => {
  const file = (key: string) => {
    const root = path.resolve(env.dataDir, "uploads");
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error("Bad storage key");
    return full;
  };
  return {
    async put(key, data) { await mkdir(path.dirname(file(key)), { recursive: true }); await writeFile(file(key), data); },
    get: (key) => readFile(file(key)).catch(() => null),
    async remove(keys) { await Promise.all(keys.map((k) => rm(file(k), { force: true }))); },
  };
})();

const supabase: Storage = {
  async put(key, data, type) {
    const r = await call(`object/${env.supabaseBucket}/${key}`, { method: "POST", body: new Uint8Array(data), headers: { "content-type": type, "x-upsert": "true" } });
    if (!r.ok) throw new Error(`Image storage refused the upload (${r.status})`);
  },
  async get(key) {
    const r = await call(`object/authenticated/${env.supabaseBucket}/${key}`);
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  },
  async remove(keys) {
    if (keys.length) await call(`object/${env.supabaseBucket}`, { method: "DELETE", body: JSON.stringify({ prefixes: keys }), headers: { "content-type": "application/json" } });
  },
};
const call = (p: string, init: RequestInit = {}) =>
  fetch(`${env.supabaseUrl}/storage/v1/${p}`, { ...init, cache: "no-store", headers: { authorization: `Bearer ${env.supabaseKey}`, apikey: env.supabaseKey!, ...init.headers } });

export const storage = (): Storage => (env.supabaseUrl && env.supabaseKey ? supabase : disk);
