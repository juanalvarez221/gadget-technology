/**
 * Verifica que cada producto del seed tenga packshot local y que las fotos
 * oficiales no se repitan (el placeholder sí puede).
 * Uso: node scripts/verify-product-images.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const PLACEHOLDER = "/products/foto-no-encontrada.jpg";

if (!fs.existsSync(dumpPath)) {
  console.error("FAIL missing catalog-seed.json");
  process.exit(1);
}

const dump = JSON.parse(fs.readFileSync(dumpPath, "utf8"));
const products = dump.products ?? [];
const missing = [];
const owners = new Map();

function assertFile(rel, owner, minBytes = 5_000) {
  const file = path.join(root, "public", rel.replace(/^\//, ""));
  if (!fs.existsSync(file) || fs.statSync(file).size < minBytes) {
    missing.push(`${owner}:${rel}`);
    return false;
  }
  return true;
}

for (const p of products) {
  if (!p.image) {
    missing.push(`${p.slug}:<empty>`);
    continue;
  }
  assertFile(p.image, p.slug);
  if (p.image === PLACEHOLDER) continue;
  const prev = owners.get(p.image);
  if (prev) missing.push(`duplicate:${p.image} (${prev} + ${p.slug})`);
  else owners.set(p.image, p.slug);
}

if (missing.length) {
  console.error("FAIL missing", missing.slice(0, 40), missing.length > 40 ? `… +${missing.length - 40}` : "");
  process.exit(1);
}

const uniqueOfficial = owners.size;
const placeholder = products.filter((p) => p.image === PLACEHOLDER).length;
console.log(
  `OK ${products.length} product images · unique official ${uniqueOfficial} · foto no encontrada ${placeholder}`
);
