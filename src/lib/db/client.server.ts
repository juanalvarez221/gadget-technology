import "server-only";
import { getPool } from "@/lib/db/pool.server";

/**
 * Postgres client with a small chainable API compatible with former
 * supabase-js call sites (`.from().select().eq()`, `.rpc()`).
 * Embedded PostgREST selects are not supported — use `dbQuery` + JOINs.
 */

export type DbError = { message: string; code?: string };
/** Prefer an explicit row/result generic at the call site when practical. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped SQL builder; callers may pass a row type.
export type DbResult<T = any> = {
  data: T | null;
  error: DbError | null;
  count: number | null;
};

type Filter =
  | { op: "eq"; column: string; value: unknown }
  | { op: "in"; column: string; value: unknown[] }
  | { op: "is"; column: string; value: null };

function qid(ident: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(ident)) {
    throw new Error(`Invalid SQL identifier: ${ident}`);
  }
  return `"${ident}"`;
}

function parseColumns(select: string): string {
  const trimmed = select.trim();
  if (!trimmed || trimmed === "*") return "*";
  if (/[()!]/.test(trimmed)) {
    throw new Error(
      `Embedded selects are not supported. Use dbQuery with JOINs. Got: ${trimmed.slice(0, 80)}`
    );
  }
  return trimmed
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((col) => (col === "*" ? "*" : qid(col)))
    .join(", ");
}

function toError(error: unknown): DbError {
  const message = error instanceof Error ? error.message : "Database error";
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code: unknown }).code)
      : undefined;
  return { message, code };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- see DbResult
class QueryBuilder<T = any> implements PromiseLike<DbResult<T>> {
  private action: "select" | "insert" | "update" | "upsert" | "delete" =
    "select";
  private columns = "*";
  private filters: Filter[] = [];
  private orderParts: string[] = [];
  private limitN: number | null = null;
  private head = false;
  private exactCount = false;
  private singleMode: false | "one" | "maybe" = false;
  private rows: Record<string, unknown>[] = [];
  private onConflict: string | null = null;
  private returning: string | null = null;

  constructor(private readonly table: string) {}

  select(
    columns = "*",
    options?: { count?: "exact"; head?: boolean }
  ): this {
    if (
      this.action === "insert" ||
      this.action === "update" ||
      this.action === "upsert"
    ) {
      this.returning = columns;
    } else {
      this.action = "select";
      this.columns = columns;
    }
    if (options?.count === "exact") this.exactCount = true;
    if (options?.head) this.head = true;
    return this;
  }

  insert(values: Record<string, unknown> | Record<string, unknown>[]): this {
    this.action = "insert";
    this.rows = Array.isArray(values) ? values : [values];
    return this;
  }

  update(values: Record<string, unknown>): this {
    this.action = "update";
    this.rows = [values];
    return this;
  }

  upsert(
    values: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string }
  ): this {
    this.action = "upsert";
    this.rows = Array.isArray(values) ? values : [values];
    this.onConflict = options?.onConflict ?? null;
    return this;
  }

  delete(): this {
    this.action = "delete";
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ op: "eq", column, value });
    return this;
  }

  in(column: string, value: unknown[]): this {
    this.filters.push({ op: "in", column, value });
    return this;
  }

  is(column: string, value: null): this {
    this.filters.push({ op: "is", column, value });
    return this;
  }

  order(
    column: string,
    options?: { ascending?: boolean; nullsFirst?: boolean }
  ): this {
    const dir = options?.ascending === false ? "DESC" : "ASC";
    const nulls =
      options?.nullsFirst === undefined
        ? ""
        : options.nullsFirst
          ? " NULLS FIRST"
          : " NULLS LAST";
    this.orderParts.push(`${qid(column)} ${dir}${nulls}`);
    return this;
  }

  limit(n: number): this {
    this.limitN = n;
    return this;
  }

  single(): this {
    this.singleMode = "one";
    this.limitN = 1;
    return this;
  }

  maybeSingle(): this {
    this.singleMode = "maybe";
    this.limitN = 1;
    return this;
  }

  then: PromiseLike<DbResult<T>>["then"] = (onfulfilled, onrejected) =>
    this.run().then(onfulfilled, onrejected);

  private whereSql(params: unknown[]): string {
    if (this.filters.length === 0) return "";
    const parts = this.filters.map((f) => {
      if (f.op === "eq") {
        params.push(f.value);
        return `${qid(f.column)} = $${params.length}`;
      }
      if (f.op === "in") {
        params.push(f.value);
        return `${qid(f.column)} = ANY($${params.length})`;
      }
      return `${qid(f.column)} IS NULL`;
    });
    return ` WHERE ${parts.join(" AND ")}`;
  }

  private async run(): Promise<DbResult<T>> {
    try {
      switch (this.action) {
        case "select":
          return await this.runSelect();
        case "insert":
          return await this.runInsert();
        case "update":
          return await this.runUpdate();
        case "upsert":
          return await this.runUpsert();
        case "delete":
          return await this.runDelete();
      }
    } catch (error) {
      return { data: null, error: toError(error), count: null };
    }
  }

  private finishRows(rows: unknown[], count: number | null): DbResult<T> {
    if (this.singleMode === "one") {
      if (rows.length !== 1) {
        return {
          data: null,
          error: {
            message:
              rows.length === 0
                ? "No rows returned for single()"
                : "Multiple rows returned for single()",
          },
          count,
        };
      }
      return { data: rows[0] as T, error: null, count };
    }
    if (this.singleMode === "maybe") {
      return { data: (rows[0] as T) ?? null, error: null, count };
    }
    return { data: rows as T, error: null, count };
  }

  private async runSelect(): Promise<DbResult<T>> {
    const table = qid(this.table);
    const params: unknown[] = [];
    const where = this.whereSql(params);

    if (this.exactCount && this.head) {
      const result = await getPool().query<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${table}${where}`,
        params
      );
      return { data: null, error: null, count: result.rows[0]?.count ?? 0 };
    }

    let sql = `SELECT ${parseColumns(this.columns)} FROM ${table}${where}`;
    if (this.orderParts.length) sql += ` ORDER BY ${this.orderParts.join(", ")}`;
    if (this.limitN !== null) {
      params.push(this.limitN);
      sql += ` LIMIT $${params.length}`;
    }
    const result = await getPool().query(sql, params);

    let count: number | null = null;
    if (this.exactCount) {
      const filterParams = params.slice(
        0,
        this.limitN !== null ? params.length - 1 : params.length
      );
      const counted = await getPool().query<{ count: number }>(
        `SELECT count(*)::int AS count FROM ${table}${where}`,
        filterParams
      );
      count = counted.rows[0]?.count ?? 0;
    }

    return this.finishRows(result.rows, count);
  }

  private async runInsert(): Promise<DbResult<T>> {
    if (this.rows.length === 0) {
      return { data: null, error: { message: "Nothing to insert" }, count: 0 };
    }
    const keys = Object.keys(this.rows[0]!);
    const table = qid(this.table);
    const params: unknown[] = [];
    const values = this.rows.map((row) => {
      const placeholders = keys.map((key) => {
        params.push(row[key] ?? null);
        return `$${params.length}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    const returning = this.returning
      ? ` RETURNING ${parseColumns(this.returning)}`
      : "";
    const sql = `INSERT INTO ${table} (${keys.map(qid).join(", ")}) VALUES ${values.join(", ")}${returning}`;
    const result = await getPool().query(sql, params);
    if (this.returning) return this.finishRows(result.rows, result.rowCount);
    return { data: null, error: null, count: result.rowCount };
  }

  private async runUpdate(): Promise<DbResult<T>> {
    const row = this.rows[0];
    if (!row || Object.keys(row).length === 0) {
      return { data: null, error: { message: "Nothing to update" }, count: 0 };
    }
    const table = qid(this.table);
    const params: unknown[] = [];
    const sets = Object.entries(row).map(([key, value]) => {
      params.push(value);
      return `${qid(key)} = $${params.length}`;
    });
    const where = this.whereSql(params);
    const returning = this.returning
      ? ` RETURNING ${parseColumns(this.returning)}`
      : "";
    const sql = `UPDATE ${table} SET ${sets.join(", ")}${where}${returning}`;
    const result = await getPool().query(sql, params);
    if (this.returning) return this.finishRows(result.rows, result.rowCount);
    return { data: null, error: null, count: result.rowCount };
  }

  private async runUpsert(): Promise<DbResult<T>> {
    if (this.rows.length === 0) {
      return { data: null, error: { message: "Nothing to upsert" }, count: 0 };
    }
    const keys = Object.keys(this.rows[0]!);
    const conflictCols = (this.onConflict ?? keys[0] ?? "id")
      .split(",")
      .map((c) => c.trim());
    const table = qid(this.table);
    const params: unknown[] = [];
    const values = this.rows.map((row) => {
      const placeholders = keys.map((key) => {
        params.push(row[key] ?? null);
        return `$${params.length}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    const updates = keys
      .filter((k) => !conflictCols.includes(k))
      .map((k) => `${qid(k)} = EXCLUDED.${qid(k)}`)
      .join(", ");
    const returning = this.returning
      ? ` RETURNING ${parseColumns(this.returning)}`
      : "";
    const sql = `INSERT INTO ${table} (${keys.map(qid).join(", ")}) VALUES ${values.join(", ")} ON CONFLICT (${conflictCols.map(qid).join(", ")}) DO UPDATE SET ${updates}${returning}`;
    const result = await getPool().query(sql, params);
    if (this.returning) return this.finishRows(result.rows, result.rowCount);
    return { data: null, error: null, count: result.rowCount };
  }

  private async runDelete(): Promise<DbResult<T>> {
    const table = qid(this.table);
    const params: unknown[] = [];
    const where = this.whereSql(params);
    const result = await getPool().query(
      `DELETE FROM ${table}${where}`,
      params
    );
    return { data: null, error: null, count: result.rowCount };
  }
}

export interface DbClient {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see DbResult
  from: <T = any>(table: string) => QueryBuilder<T>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see DbResult
  rpc: <T = any>(
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<DbResult<T>>;
}

function createClient(): DbClient {
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see DbResult
    from<T = any>(table: string) {
      return new QueryBuilder<T>(table);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see DbResult
    async rpc<T = any>(fn: string, args: Record<string, unknown> = {}) {
      if (!/^[a-z_][a-z0-9_]*$/i.test(fn)) {
        return {
          data: null,
          error: { message: `Invalid function name: ${fn}` },
          count: null,
        };
      }
      try {
        const keys = Object.keys(args);
        const params: unknown[] = [];
        const named = keys
          .map((key) => {
            if (!/^[a-z_][a-z0-9_]*$/i.test(key)) {
              throw new Error(`Invalid RPC argument: ${key}`);
            }
            params.push(args[key]);
            return `${key} := $${params.length}`;
          })
          .join(", ");
        const result = await getPool().query(
          `SELECT * FROM ${qid(fn)}(${named})`,
          params
        );
        if (result.rows.length === 1) {
          const row = result.rows[0] as Record<string, unknown>;
          const values = Object.values(row);
          if (values.length === 1) {
            return { data: values[0] as T, error: null, count: 1 };
          }
          return { data: row as T, error: null, count: 1 };
        }
        return {
          data: result.rows as T,
          error: null,
          count: result.rowCount,
        };
      } catch (error) {
        return { data: null, error: toError(error), count: null };
      }
    },
  };
}

let cached: DbClient | null = null;

/** Server-side database client. */
export function getDb(): DbClient {
  if (!cached) cached = createClient();
  return cached;
}
