#!/usr/bin/env node
/**
 * Applies SQL files in db/migrations/ in lexicographic order.
 * Tracks applied files in public.schema_migrations.
 *
 * Usage: node --env-file=.env scripts/db/migrate.mjs
 *        npm run db:migrate
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const ROOT = process.cwd();
const MIGRATIONS_DIR = join(ROOT, "db", "migrations");

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      "[db:migrate] Missing DATABASE_URL. Run `npm run db:start` then `npm run db:env`."
    );
    process.exit(1);
  }
  return url;
}

function checksum(sql) {
  return createHash("sha256").update(sql).digest("hex");
}

async function main() {
  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        id text PRIMARY KEY,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith(".sql"))
      .sort();

    const { rows: applied } = await client.query(
      `SELECT id FROM public.schema_migrations`
    );
    const done = new Set(applied.map((r) => r.id));

    let appliedCount = 0;
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
      const sum = checksum(sql);
      process.stdout.write(`[db:migrate] applying ${file} … `);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO public.schema_migrations (id, checksum) VALUES ($1, $2)`,
          [file, sum]
        );
        await client.query("COMMIT");
        console.log("ok");
        appliedCount += 1;
      } catch (error) {
        await client.query("ROLLBACK");
        console.log("FAILED");
        throw error;
      }
    }

    if (appliedCount === 0) {
      console.log("[db:migrate] Already up to date.");
    } else {
      console.log(`[db:migrate] Applied ${appliedCount} migration(s).`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("[db:migrate]", error.message ?? error);
  process.exit(1);
});
