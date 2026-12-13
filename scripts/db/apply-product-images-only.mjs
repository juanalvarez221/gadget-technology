#!/usr/bin/env node
/**
 * IMAGES ONLY. Never writes product_prices or inventory_levels.
 *
 * Fills public.product_images when the current URL is empty, placeholder,
 * types/*, or foto-no-encontrada, AND a unique packshot exists on disk
 * (public/products/{slug}.* or public/products/gtin/{ean}.jpg).
 *
 * Skips admin uploads (/products/uploads/...) and existing official photos.
 *
 *   node --env-file=.env scripts/db/apply-product-images-only.mjs
 *   node --env-file=.env scripts/db/apply-product-images-only.mjs --dry-run
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const MIN_BYTES = 5000;
const EXTS = /\.(jpe?g|png|webp)$/i;
const dryRun = process.argv.includes("--dry-run");

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      "[apply-images] Missing DATABASE_URL. Do not run db:seed; this script only updates product_images."
    );
    process.exit(1);
  }
  return url;
}

function normalizeFile(rel) {
  return String(rel ?? "")
    .trim()
    .split(/[?#]/, 1)[0]
    .replace(/^\/products\//, "")
    .replace(/\\/g, "/")
    .toLowerCase();
}

function isMissing(url) {
  const name = normalizeFile(url);
  return (
    !name ||
    name.startsWith("types/") ||
    name === "foto-no-encontrada.jpg" ||
    name === "placeholder.jpg"
  );
}

function isUpload(url) {
  return normalizeFile(url).startsWith("uploads/");
}

function productsDir() {
  return join(process.cwd(), "public", "products");
}

function listPackshots() {
  const dir = productsDir();
  const files = new Map();
  const add = (rel, full) => {
    try {
      const st = statSync(full);
      if (!st.isFile() || st.size < MIN_BYTES) return;
      files.set(rel.toLowerCase(), `/products/${rel.replace(/\\/g, "/")}`);
    } catch {
      // skip
    }
  };
  if (!existsSync(dir)) {
    console.error(`[apply-images] No existe ${dir}`);
    process.exit(1);
  }
  for (const name of readdirSync(dir)) {
    const lower = name.toLowerCase();
    if (!EXTS.test(lower)) continue;
    if (lower === "foto-no-encontrada.jpg" || lower === "placeholder.jpg") continue;
    add(name, join(dir, name));
  }
  const gtinDir = join(dir, "gtin");
  if (existsSync(gtinDir)) {
    for (const name of readdirSync(gtinDir)) {
      if (!EXTS.test(name)) continue;
      add(`gtin/${name}`, join(gtinDir, name));
    }
  }
  return files;
}

function gtinsOf(sku, name, slug) {
  const found = new Set();
  const add = (digits) => {
    if (!/^\d{8,14}$/.test(digits)) return;
    found.add(digits);
    if (digits.length === 11) {
      found.add(`0${digits}`);
      found.add(`00${digits}`);
    }
    if (digits.length === 12) found.add(`0${digits}`);
  };
  for (const raw of [sku, name, slug]) {
    const s = String(raw ?? "").replace(/\s+/g, "");
    if (/^\d{8,14}$/.test(s)) add(s);
    for (const m of s.match(/\d{11,14}/g) ?? []) add(m);
  }
  return [...found];
}

function pickUrl(product, files, used) {
  const claim = (rel) => {
    const key = rel.toLowerCase();
    if (used.has(key) || !files.has(key)) return null;
    used.add(key);
    return files.get(key);
  };
  for (const gtin of gtinsOf(product.sku, product.name, product.slug)) {
    const url = claim(`gtin/${gtin}.jpg`);
    if (url) return url;
  }
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    const url = claim(`${product.slug}.${ext}`);
    if (url) return url;
  }
  return null;
}

async function main() {
  const files = listPackshots();
  console.log(
    `[apply-images] ${dryRun ? "DRY-RUN " : ""}packshots on disk: ${files.size}. Never touches prices or stock.`
  );

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();
  try {
    const { rows } = await client.query(`
      SELECT p.id, p.slug, p.sku, p.name,
             (
               SELECT pi.url
               FROM public.product_images pi
               WHERE pi.product_id = p.id
               ORDER BY pi.is_primary DESC, pi.sort_order ASC
               LIMIT 1
             ) AS url,
             (
               SELECT pi.id
               FROM public.product_images pi
               WHERE pi.product_id = p.id
               ORDER BY pi.is_primary DESC, pi.sort_order ASC
               LIMIT 1
             ) AS image_id
      FROM public.products p
      WHERE p.status IN ('active', 'draft')
      ORDER BY p.slug
    `);

    const used = new Set();
    for (const row of rows) {
      if (isMissing(row.url) || isUpload(row.url)) continue;
      const key = normalizeFile(row.url);
      if (key) used.add(key);
    }

    let filled = 0;
    let skippedUpload = 0;
    let skippedOfficial = 0;
    let stillMissing = 0;

    await client.query("BEGIN");
    for (const row of rows) {
      if (isUpload(row.url)) {
        skippedUpload += 1;
        continue;
      }
      if (!isMissing(row.url)) {
        skippedOfficial += 1;
        continue;
      }
      const next = pickUrl(row, files, used);
      if (!next) {
        stillMissing += 1;
        continue;
      }
      filled += 1;
      if (dryRun) {
        console.log(`  would-fill ${row.slug} -> ${next}`);
        continue;
      }
      if (row.image_id) {
        await client.query(
          `UPDATE public.product_images
           SET url = $2, updated_at = now()
           WHERE id = $1`,
          [row.image_id, next]
        );
      } else {
        await client.query(
          `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
           VALUES ($1, $2, 0, true)`,
          [row.id, next]
        );
      }
    }
    if (dryRun) {
      await client.query("ROLLBACK");
    } else {
      await client.query("COMMIT");
    }

    console.log(
      `[apply-images] filled=${filled} kept-uploads=${skippedUpload} kept-official=${skippedOfficial} still-placeholder=${stillMissing}`
    );
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[apply-images]", err);
  process.exit(1);
});
