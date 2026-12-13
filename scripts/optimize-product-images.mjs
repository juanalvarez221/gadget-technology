#!/usr/bin/env node
/**
 * Optimiza fotos de producto ANTES de commitearlas: mismo nombre y formato
 * (no rompe referencias en el catálogo ni en la base), lado mayor ≤ 1600 px,
 * calidad web. Solo reemplaza si el resultado pesa menos.
 *
 *   node scripts/optimize-product-images.mjs              → public/products
 *   node scripts/optimize-product-images.mjs ruta1 ruta2  → solo esos archivos
 *
 * Los originales quedan en storage/image-originals/ (fuera de git).
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

// Sin caché: en Windows libvips retiene el archivo y no deja sobrescribirlo.
sharp.cache(false);

const ROOT = path.resolve("public/products");
const BACKUP = path.resolve("storage/image-originals");
const MAX_SIDE = 1600;
const MIN_BYTES = 300 * 1024;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "uploads" ? [] : walk(full);
    return [full];
  });
}

const targets = (process.argv.length > 2 ? process.argv.slice(2).map((p) => path.resolve(p)) : walk(ROOT))
  .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
  .filter((file) => statSync(file).size >= MIN_BYTES);

let before = 0;
let after = 0;
let changed = 0;
for (const file of targets) {
  const size = statSync(file).size;
  const ext = path.extname(file).toLowerCase();
  const pipeline = sharp(readFileSync(file), { failOn: "none" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true });
  const output =
    ext === ".png"
      ? await pipeline.png({ compressionLevel: 9, palette: true, quality: 85, effort: 8 }).toBuffer()
      : ext === ".webp"
        ? await pipeline.webp({ quality: 82, effort: 5 }).toBuffer()
        : await pipeline.jpeg({ quality: 82, progressive: true, mozjpeg: true }).toBuffer();

  before += size;
  if (output.length >= size) {
    after += size;
    continue;
  }
  const backup = path.join(BACKUP, path.relative(path.resolve("."), file));
  mkdirSync(path.dirname(backup), { recursive: true });
  copyFileSync(file, backup);
  writeFileSync(file, output);
  after += output.length;
  changed += 1;
}

const mb = (n) => (n / 1048576).toFixed(1);
console.log(
  `[optimize-images] ${changed}/${targets.length} optimizadas · ${mb(before)} MB → ${mb(after)} MB · originales en ${path.relative(".", BACKUP)}`
);
