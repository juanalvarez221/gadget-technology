/**
 * Verifica que cada producto tenga packshot local único (+ galería).
 * Uso: node scripts/verify-product-images.mjs
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseExpansion(source) {
  const products = [];
  const re =
    /make\(\{\s*slug:\s*"([^"]+)"\s*,\s*name:\s*"((?:\\.|[^"\\])*)"\s*,\s*brand:\s*"([^"]+)"\s*,\s*category:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(source))) {
    products.push({ slug: m[1], image: `/products/${m[1]}.jpg`, gallery: [] });
  }
  return products;
}

function parseCore(source) {
  const products = [];
  const re =
    /slug:\s*"([^"]+)"[\s\S]*?image:\s*"([^"]+)"([\s\S]*?)(?=\n\s*\{|\n\];|\nexport )/g;
  let m;
  while ((m = re.exec(source))) {
    if (!m[2].startsWith("/products/")) continue;
    const rest = m[3] || "";
    const galleryBlock = rest.match(/gallery:\s*\[([\s\S]*?)\]/);
    const gallery = galleryBlock
      ? [...galleryBlock[1].matchAll(/"(\/products\/[^"]+)"/g)].map((x) => x[1])
      : [];
    products.push({ slug: m[1], image: m[2], gallery });
  }
  return products;
}

const all = [
  ...parseCore(fs.readFileSync(path.join(root, "src/data/products.ts"), "utf8")),
  ...parseExpansion(fs.readFileSync(path.join(root, "src/data/catalogExpansion.ts"), "utf8")),
];

const missing = [];
const primaryHashes = new Map();

function assertFile(rel, owner, minBytes = 12_000) {
  const file = path.join(root, "public", rel.replace(/^\//, ""));
  if (!fs.existsSync(file) || fs.statSync(file).size < minBytes) {
    missing.push(`${owner}:${rel}`);
    return false;
  }
  return true;
}

for (const p of all) {
  if (!assertFile(p.image, p.slug, 20_000)) continue;
  const buf = fs.readFileSync(path.join(root, "public", p.image.replace(/^\//, "")));
  const h = crypto.createHash("sha1").update(buf).digest("hex");
  const list = primaryHashes.get(h) || [];
  list.push(p.slug);
  primaryHashes.set(h, list);

  for (const g of p.gallery || []) assertFile(g, p.slug, 12_000);
}

const dups = [...primaryHashes.entries()].filter(([, s]) => s.length > 1);

if (missing.length || dups.length) {
  console.error("FAIL missing", missing);
  console.error("FAIL dups", dups.map(([, s]) => s));
  process.exit(1);
}
console.log(`OK ${all.length} productos, ${primaryHashes.size} packshots principales únicos`);
