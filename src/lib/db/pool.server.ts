import "server-only";
import pg from "pg";
import { requireDatabaseUrl } from "@/lib/env.server";

const { Pool } = pg;

declare global {
  var __gadgetPgPool: import("pg").Pool | undefined;
}

/** Shared connection pool. Server-only. */
export function getPool(): pg.Pool {
  if (globalThis.__gadgetPgPool) return globalThis.__gadgetPgPool;
  const pool = new Pool({
    connectionString: requireDatabaseUrl(),
    max: 10,
    idleTimeoutMillis: 30_000,
  });
  globalThis.__gadgetPgPool = pool;
  return pool;
}

export async function dbQuery<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

export async function dbQueryOne<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await dbQuery<T>(text, params);
  return rows[0] ?? null;
}

export async function dbExecute(
  text: string,
  params: unknown[] = []
): Promise<number> {
  const result = await getPool().query(text, params);
  return result.rowCount ?? 0;
}

/**
 * Runs `fn` against a single checked-out client wrapped in BEGIN/COMMIT,
 * rolling back on any thrown error. Needed for multi-table writes (e.g.
 * product + price + images + inventory) that must land atomically.
 */
export async function withTransaction<T>(
  fn: (
    query: <R extends pg.QueryResultRow = pg.QueryResultRow>(
      text: string,
      params?: unknown[]
    ) => Promise<R[]>
  ) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const query = async <R extends pg.QueryResultRow = pg.QueryResultRow>(
      text: string,
      params: unknown[] = []
    ): Promise<R[]> => {
      const result = await client.query<R>(text, params);
      return result.rows;
    };
    const result = await fn(query);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
