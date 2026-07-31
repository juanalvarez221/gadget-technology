#!/usr/bin/env node
/**
 * Crea `.env` en la raíz copiando la plantilla vacía (scripts/env.plantilla).
 * No sobrescribe un `.env` ya existente.
 * Uso: npm run env:init
 *
 * El único archivo que debes editar con tus claves es `.env`.
 */
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const target = join(root, ".env");
const plantilla = join(root, "scripts", "env.plantilla");

if (existsSync(target)) {
  console.log("[env:init] Ya existe .env — no se sobrescribe.");
  process.exit(0);
}

if (!existsSync(plantilla)) {
  console.error("[env:init] Falta scripts/env.plantilla");
  process.exit(1);
}

copyFileSync(plantilla, target);
console.log("[env:init] Creado .env — rellena OpenAI, DATABASE_URL, etc.");
