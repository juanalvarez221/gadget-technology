#!/usr/bin/env node
/**
 * Postgres reachability + schema smoke check.
 *
 * Connects directly with `pg` using DATABASE_URL. BLOCKED (exit 2) when
 * credentials are absent — that is a platform task, not a code failure.
 */
import pg from "pg";
import { createReport, read } from "./_lib.mjs";

/** Expected tables from db/migrations. */
const TABLES = [
  "categories",
  "products",
  "product_images",
  "product_relations",
  "inventory_levels",
  "store_policies",
  "orders",
  "order_items",
  "payments",
  "payment_events",
  "chat_sessions",
  "chat_messages",
  "user_roles",
];

async function main() {
  const report = createReport("verify:database");

  const url = read("DATABASE_URL");
  if (!url) {
    report.blocked(
      "credentials",
      "DATABASE_URL required (start Docker with `npm run db:start`, then `npm run db:env`)"
    );
    return report.finish();
  }

  const client = new pg.Client({ connectionString: url });

  try {
    await client.connect();
    report.ok("connection", "reachable");
  } catch (error) {
    report.blocked(
      "connection",
      error instanceof Error ? error.message : "unreachable"
    );
    return report.finish();
  }

  try {
    for (const table of TABLES) {
      try {
        const { rows } = await client.query(
          `SELECT to_regclass($1) AS reg`,
          [`public.${table}`]
        );
        if (!rows[0]?.reg) {
          report.fail(table, "missing — run `npm run db:migrate`");
          continue;
        }

        const { rows: countRows } = await client.query(
          `SELECT count(*)::int AS total FROM public.${table}`
        );
        const total = countRows[0]?.total ?? 0;
        const isSeedTable = table === "products" || table === "categories";

        if (isSeedTable && total === 0) {
          report.fail(table, "table exists but is empty — run `npm run db:seed`");
        } else {
          report.ok(table, `rows: ${total}`);
        }
      } catch (error) {
        report.fail(table, error instanceof Error ? error.message : "query failed");
      }
    }
  } finally {
    await client.end();
  }

  return report.finish();
}

await main();
