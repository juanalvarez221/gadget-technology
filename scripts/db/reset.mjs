#!/usr/bin/env node
/**
 * Drops and recreates the public + auth schemas, then reapplies migrations.
 * Dev only. Usage: npm run db:reset
 */
import { spawnSync } from "node:child_process";
import pg from "pg";

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("[db:reset] Missing DATABASE_URL.");
    process.exit(1);
  }
  return url;
}

async function main() {
  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();
  try {
    console.log("[db:reset] Dropping schemas…");
    await client.query(`
      DROP SCHEMA IF EXISTS public CASCADE;
      DROP SCHEMA IF EXISTS auth CASCADE;
      DROP SCHEMA IF EXISTS extensions CASCADE;
      CREATE SCHEMA public;
      GRANT ALL ON SCHEMA public TO CURRENT_USER;
      GRANT ALL ON SCHEMA public TO public;
    `);
  } finally {
    await client.end();
  }

  const result = spawnSync(
    process.execPath,
    ["--env-file=.env", "scripts/db/migrate.mjs"],
    { stdio: "inherit", cwd: process.cwd(), shell: false }
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
  console.log("[db:reset] Done.");
}

main().catch((error) => {
  console.error("[db:reset]", error.message ?? error);
  process.exit(1);
});
