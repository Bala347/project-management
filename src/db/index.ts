import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Any Postgres-flavoured Drizzle database built on our schema (Neon in the app, PGlite in tests). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

let _db: Db | null = null;

/** Lazily create the client so DATABASE_URL can be loaded first (e.g. by the MCP server). */
export function db(): Db {
  if (!_db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it to .env (see .env.example).");
    _db = drizzle(neon(url), { schema }) as unknown as Db;
  }
  return _db;
}

/** Use a different database (tests). */
export function setDb(instance: Db | null) {
  _db = instance;
}
