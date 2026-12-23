import "server-only";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "../env";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export * as t from "./schema";

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function connect(): Promise<Db> {
  if (env.databaseUrl) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    // prepare:false keeps this compatible with transaction poolers such as Supabase's.
    const client = postgres(env.databaseUrl, { prepare: false, max: process.env.VERCEL ? 3 : 10, idle_timeout: 20, onnotice: () => {} });
    const db = drizzle(client, { schema });
    if (process.env.AUTO_MIGRATE === "1") {
      const { migrate } = await import("drizzle-orm/postgres-js/migrator");
      await migrate(db, { migrationsFolder });
    }
    return db as unknown as Db;
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set. The local database only works on your own machine.");
  // No connection string: a real Postgres compiled to WebAssembly, stored in .data/db.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = path.join(env.dataDir, "db");
  if (!existsSync(env.dataDir)) mkdirSync(env.dataDir, { recursive: true });
  const db = drizzle(new PGlite(dir), { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Db;
}

// Kept on globalThis so hot reloads in development reuse one connection.
const store = globalThis as unknown as { __digirobeDb?: Promise<Db> };
export function getDb(): Promise<Db> {
  return (store.__digirobeDb ??= connect().catch((e) => {
    store.__digirobeDb = undefined;
    throw e;
  }));
}
