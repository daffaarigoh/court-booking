import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import pg from "pg";
import * as schema from "./schema.js";

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export function connect(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  return { pool, db: drizzle(pool, { schema }) as Db };
}

export const migrate = (db: Db) =>
  runMigrations(db, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });

const EXCLUSION_VIOLATION = "23P01";

/** True when PostgreSQL refused a reservation because the court is already taken. */
export function isOverlap(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ((current as { code?: string }).code === EXCLUSION_VIOLATION) return true;
  }
  return false;
}
