#!/usr/bin/env node
/**
 * Escribe DATABASE_URL en `.env` apuntando al Postgres de docker-compose.
 *
 * Prerrequisito: `npm run db:start`
 * Uso: npm run db:env
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const ENV_PATH = join(ROOT, ".env");

const DEFAULT_URL =
  "postgresql://gadget:gadget@127.0.0.1:5432/gadget?sslmode=disable";

function fail(message) {
  console.error(`[db:env] ${message}`);
  process.exit(1);
}

function upsertEnv(contents, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  if (pattern.test(contents)) {
    return contents.replace(pattern, line);
  }
  return `${contents.trimEnd()}\n${line}\n`;
}

function removeEnv(contents, key) {
  return contents.replace(new RegExp(`^${key}=.*\\r?\\n?`, "gm"), "");
}

function main() {
  if (!existsSync(ENV_PATH)) {
    fail("No existe `.env`. Ejecutá primero: npm run env:init");
  }

  const url = process.env.DATABASE_URL_OVERRIDE?.trim() || DEFAULT_URL;

  let env = readFileSync(ENV_PATH, "utf8");
  env = upsertEnv(env, "DATABASE_URL", url);

  // Remove legacy Supabase keys so they cannot accidentally be reused.
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_DB_URL",
    "SUPABASE_URL",
  ]) {
    env = removeEnv(env, key);
  }

  // Rename catalog provider value if still set to supabase.
  env = env.replace(
    /^CATALOG_PROVIDER=supabase\s*$/m,
    "CATALOG_PROVIDER=postgres"
  );

  writeFileSync(ENV_PATH, env, "utf8");
  console.log("[db:env] `.env` listo para Postgres local:");
  console.log("  - DATABASE_URL");
  console.log("[db:env] Siguiente: npm run db:migrate");
}

main();
