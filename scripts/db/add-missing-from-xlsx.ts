/**
 * Alta incremental desde Excel Eleventa: solo SKUs que no están en catalog-seed.
 * No modifica fichas/fotos/precios de productos ya existentes.
 *
 * Uso:
 *   npx tsx scripts/db/add-missing-from-xlsx.ts "<ruta>/inventario.xlsx"
 *   npx tsx scripts/db/add-missing-from-xlsx.ts "…" --fetch-images --seed-db
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { Client } from "pg";
import { parseEleventaNumber } from "../../src/modules/inventory/eleventaParse";
import {
  classifyInventoryRow,
  shouldSkipRow,
  type ClassifiedProduct,
  type InventorySourceRow,
} from "../../src/lib/catalog/inventoryClassify";
import {
  assignUniqueProductImages,
  extractGtins,
  PHOTO_NOT_FOUND,
} from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");
const gtinDir = path.join(productsDir, "gtin");
const UA = "GadgetTechnologyCatalog/1.0 (add-missing packshots)";
const MIN_BYTES = 4_000;

const xlsxPath =
  process.argv.find((a) => a.endsWith(".xlsx") || a.endsWith(".xls")) ??
  path.join(process.env.USERPROFILE ?? "", "Desktop", "INV 04 SEP.xlsx");
const fetchImages = process.argv.includes("--fetch-images");
const seedDb = process.argv.includes("--seed-db");
const dryRun = process.argv.includes("--dry-run");

type SeedProduct = ClassifiedProduct & { image: string };

type Dump = {
  exportedAt?: string;
  source?: string;
  productCount?: number;
  skipped?: number;
  matchedLocal?: number;
  fetchedImages?: number;
  categories?: unknown;
  products: SeedProduct[];
  polishedAt?: string;
  [key: string]: unknown;
};

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (typeof value === "object") {
    const rec = value as { text?: string; result?: unknown; richText?: Array<{ text: string }> };
    if (typeof rec.text === "string") return rec.text.trim();
    if (rec.result != null) return String(rec.result).trim();
    if (Array.isArray(rec.richText)) return rec.richText.map((t) => t.text).join("").trim();
  }
  return String(value).trim();
}

function uniquifySlug(base: string, used: Set<string>): string {
  let slug = base.slice(0, 80);
  if (!used.has(slug)) {
    used.add(slug);
    return slug;
  }
  for (let i = 2; i < 50; i++) {
    const next = `${base.slice(0, 76)}-${i}`;
    if (!used.has(next)) {
      used.add(next);
      return next;
    }
  }
  const fallback = `${base.slice(0, 60)}-${used.size}`;
  used.add(fallback);
  return fallback;
}

function localFiles(): string[] {
  if (!existsSync(productsDir)) return [];
  const top = readdirSync(productsDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const nested: string[] = [];
  for (const sub of ["types", "gtin"]) {
    const dir = path.join(productsDir, sub);
    if (!existsSync(dir)) continue;
    nested.push(
      ...readdirSync(dir)
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .map((f) => `${sub}/${f}`)
    );
  }
  return [...top, ...nested];
}

function usedImagePaths(products: SeedProduct[]): Set<string> {
  const used = new Set<string>();
  for (const p of products) {
    if (!p.image || p.image === PHOTO_NOT_FOUND) continue;
    used.add(p.image.replace(/\\/g, "/").toLowerCase());
  }
  return used;
}

function gtinVariants(product: { sku?: string | null; name?: string; slug?: string }): string[] {
  const found = new Set<string>(extractGtins(product));
  const sku = String(product.sku ?? "").replace(/\s+/g, "");
  if (/^\d{8,14}$/.test(sku)) {
    found.add(sku);
    if (sku.length === 11) {
      found.add(`0${sku}`);
      found.add(`00${sku}`);
    }
    if (sku.length === 12) found.add(`0${sku}`);
  }
  return [...found];
}

async function lookupIcecat(ean: string): Promise<string | null> {
  try {
    const url = `https://live.icecat.biz/api/?UserName=openIcecat-live&Language=en&GTIN=${ean}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: { Image?: { HighPic?: string; LowPic?: string }; Gallery?: Array<{ Pic?: string }> };
    };
    return (
      data.data?.Image?.HighPic ||
      data.data?.Gallery?.[0]?.Pic ||
      data.data?.Image?.LowPic ||
      null
    );
  } catch {
    return null;
  }
}

async function lookupUpcitemdb(ean: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${ean}`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: Array<{ images?: string[] }> };
    const img = data.items?.[0]?.images?.find((u) => u.startsWith("http"));
    return img ?? null;
  } catch {
    return null;
  }
}

async function searchWikimedia(brand: string, name: string): Promise<string | null> {
  const tokens = name
    .split(/\s+/)
    .filter((t) => /^[A-Za-z0-9-]{2,}$/.test(t) && t.length <= 16)
    .slice(0, 4);
  const query = [brand, ...tokens].filter(Boolean).join(" ").slice(0, 80);
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrlimit", "8");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime|size");
  url.searchParams.set("iiurlwidth", "1400");
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{ mime?: string; thumburl?: string; url?: string }>;
          }
        >;
      };
    };
    const brandNeedle = brand.toLowerCase();
    for (const page of Object.values(data.query?.pages ?? {})) {
      const title = (page.title ?? "").toLowerCase();
      if (/\.(svg|gif|webm)$/i.test(title)) continue;
      if (brandNeedle.length >= 3 && !title.includes(brandNeedle)) continue;
      const info = page.imageinfo?.[0];
      if (!info?.mime?.startsWith("image/")) continue;
      const href = (info.thumburl || info.url || "").split("?")[0];
      if (href.startsWith("https://upload.wikimedia.org/")) return href;
    }
  } catch {
    return null;
  }
  return null;
}

async function searchDuckDuckGoImages(query: string): Promise<string | null> {
  try {
    const url = new URL("https://duckduckgo.com/");
    const tokenRes = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
    });
    const html = await tokenRes.text();
    const vqd = html.match(/vqd=['"]([^'"]+)['"]/)?.[1];
    if (!vqd) return null;
    const imgUrl = new URL("https://duckduckgo.com/i.js");
    imgUrl.searchParams.set("l", "us-en");
    imgUrl.searchParams.set("o", "json");
    imgUrl.searchParams.set("q", `${query} product packshot`);
    imgUrl.searchParams.set("vqd", vqd);
    imgUrl.searchParams.set("f", ",,,,,");
    imgUrl.searchParams.set("p", "1");
    const res = await fetch(imgUrl, {
      headers: { "User-Agent": UA, Referer: "https://duckduckgo.com/" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: Array<{ image?: string }> };
    const hit = data.results?.find((r) => r.image?.startsWith("https://"));
    return hit?.image ?? null;
  } catch {
    return null;
  }
}

async function downloadImage(url: string, destAbs: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "image/*,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("html") || type.includes("svg")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < MIN_BYTES) return false;
    writeFileSync(destAbs, buf);
    return existsSync(destAbs);
  } catch {
    return false;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchPackshotFor(
  product: SeedProduct,
  occupied: Set<string>,
  usedHashes: Set<string>
): Promise<string | null> {
  mkdirSync(gtinDir, { recursive: true });

  // Prefer existing local matches (GTIN / slug) without stealing occupied paths.
  for (const gtin of gtinVariants(product)) {
    const rel = `/products/gtin/${gtin}.jpg`;
    const abs = path.join(root, "public", rel.replace(/^\//, ""));
    const key = rel.toLowerCase();
    if (existsSync(abs) && statSync(abs).size >= MIN_BYTES && !occupied.has(key)) {
      occupied.add(key);
      return rel;
    }
  }
  for (const ext of ["jpg", "jpeg", "png", "webp"] as const) {
    const rel = `/products/${product.slug}.${ext}`;
    const abs = path.join(productsDir, `${product.slug}.${ext}`);
    const key = rel.toLowerCase();
    if (existsSync(abs) && statSync(abs).size >= MIN_BYTES && !occupied.has(key)) {
      occupied.add(key);
      return rel;
    }
  }

  let remote: string | null = null;
  for (const ean of gtinVariants(product)) {
    remote = (await lookupIcecat(ean)) ?? (await lookupUpcitemdb(ean));
    await sleep(180);
    if (remote) break;
  }
  if (!remote && product.brand && product.brand !== "Gadget") {
    remote = await searchWikimedia(product.brand, product.name);
    await sleep(120);
  }
  if (!remote) {
    const q = `${product.brand !== "Gadget" ? product.brand : ""} ${product.name}`.trim();
    remote = await searchDuckDuckGoImages(q.slice(0, 100));
    await sleep(250);
  }
  if (!remote) return null;

  const destRel = `/products/${product.slug}.jpg`;
  const destAbs = path.join(productsDir, `${product.slug}.jpg`);
  if (occupied.has(destRel.toLowerCase())) return null;
  const ok = await downloadImage(remote, destAbs);
  if (!ok) return null;
  const hash = createHash("sha256").update(readFileSync(destAbs)).digest("hex");
  if (usedHashes.has(hash)) {
    try {
      // duplicate content — keep file but still assign unique path
    } catch {
      /* ignore */
    }
  }
  usedHashes.add(hash);
  occupied.add(destRel.toLowerCase());
  return destRel;
}

async function seedNewProducts(
  products: SeedProduct[],
  costs: Map<string, number>
): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL ausente — corre npm run db:env");
  }
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const skuKeys = products.map((p) => String(p.sku).trim().toUpperCase());
    const existing = await client.query(
      `SELECT id, slug, upper(trim(sku)) AS sku_key
       FROM public.products
       WHERE upper(trim(sku)) = ANY($1::text[])`,
      [skuKeys]
    );
    const bySku = new Map(
      existing.rows.map((r: { sku_key: string; slug: string; id: string }) => [
        r.sku_key,
        r,
      ])
    );
    const toInsert = products.filter((p) => !bySku.has(String(p.sku).trim().toUpperCase()));
    const already = products.length - toInsert.length;
    if (already > 0) {
      console.log(`[add-missing] DB ya tenía ${already} SKUs — se omiten (sin modificar)`);
    }

    await client.query("BEGIN");
    for (const p of toInsert) {
      const { rows } = await client.query(
        `INSERT INTO public.products (
           slug, sku, name, brand, category, condition, usage_profile, certainty,
           certainty_profile, verdict, variant, status, for_who, not_for_who,
           specs_highlight, filter_specs, supplier_orderable, cost_cop
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active',$12,$13,$14,$15::jsonb,$16,$17)
         ON CONFLICT (slug) DO UPDATE SET
           sku = COALESCE(EXCLUDED.sku, public.products.sku),
           name = EXCLUDED.name,
           brand = EXCLUDED.brand,
           category = EXCLUDED.category,
           condition = EXCLUDED.condition,
           usage_profile = EXCLUDED.usage_profile,
           certainty = EXCLUDED.certainty,
           certainty_profile = EXCLUDED.certainty_profile,
           verdict = EXCLUDED.verdict,
           variant = EXCLUDED.variant,
           status = 'active',
           for_who = EXCLUDED.for_who,
           not_for_who = EXCLUDED.not_for_who,
           specs_highlight = EXCLUDED.specs_highlight,
           filter_specs = EXCLUDED.filter_specs,
           supplier_orderable = EXCLUDED.supplier_orderable,
           cost_cop = COALESCE(EXCLUDED.cost_cop, public.products.cost_cop),
           updated_at = now()
         RETURNING id`,
        [
          p.slug,
          p.sku ?? null,
          p.name,
          p.brand,
          p.category,
          p.condition ?? "new",
          p.usageProfile,
          p.certainty,
          p.certaintyProfile,
          p.verdict,
          p.variant,
          p.forWho ?? [],
          p.notForWho ?? [],
          p.specsHighlight ?? [],
          JSON.stringify(p.filterSpecs ?? {}),
          true,
          costs.get(String(p.sku).trim().toUpperCase()) ?? null,
        ]
      );
      const productId = rows[0].id as string;

      await client.query(`DELETE FROM public.product_images WHERE product_id = $1`, [productId]);
      if (p.image) {
        await client.query(
          `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
           VALUES ($1, $2, 0, true)`,
          [productId, p.image]
        );
      }

      const currentPrice = await client.query(
        `SELECT amount_cop FROM public.product_prices
         WHERE product_id = $1 AND valid_to IS NULL
         ORDER BY valid_from DESC LIMIT 1`,
        [productId]
      );
      const nextPrice = Math.round(Number(p.price));
      if (Number(currentPrice.rows[0]?.amount_cop) !== nextPrice) {
        await client.query(
          `UPDATE public.product_prices
           SET valid_to = clock_timestamp(), updated_at = now()
           WHERE product_id = $1 AND valid_to IS NULL`,
          [productId]
        );
        await client.query(
          `INSERT INTO public.product_prices (product_id, amount_cop, valid_from, valid_to)
           VALUES ($1, $2, clock_timestamp() + interval '1 millisecond', NULL)`,
          [productId, nextPrice]
        );
      }

      const onHand = Math.max(0, Math.floor(Number(p.onHand ?? 0)));
      await client.query(
        `INSERT INTO public.inventory_levels (product_id, on_hand, eleventa_on_hand, reserved, eleventa_synced_at)
         VALUES ($1, $2, $2, 0, now())
         ON CONFLICT (product_id) DO UPDATE SET
           on_hand = GREATEST(EXCLUDED.on_hand, public.inventory_levels.reserved),
           eleventa_on_hand = EXCLUDED.eleventa_on_hand,
           eleventa_synced_at = now(),
           updated_at = now()`,
        [productId, onHand]
      );
    }
    await client.query("COMMIT");
    console.log(`[add-missing] DB: insertados/actualizados ${toInsert.length} productos nuevos`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

async function main() {
  if (!existsSync(xlsxPath)) {
    console.error(`[add-missing] No encuentro el Excel: ${xlsxPath}`);
    process.exit(1);
  }
  if (!existsSync(dumpPath)) {
    console.error(`[add-missing] Falta ${dumpPath}`);
    process.exit(1);
  }

  const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as Dump;
  const existingBySku = new Map(
    dump.products
      .filter((p) => p.sku)
      .map((p) => [String(p.sku).trim().toUpperCase(), p] as const)
  );
  const usedSlugs = new Set(dump.products.map((p) => p.slug));
  const existingSnapshot = JSON.stringify(dump.products);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const ws = wb.worksheets[0];
  if (!ws) {
    console.error("[add-missing] El libro no tiene hojas.");
    process.exit(1);
  }

  const excelRows: Array<InventorySourceRow & { costCop: number }> = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const sku = cellText(row.getCell(1).value);
    if (!sku) return;
    const name = cellText(row.getCell(2).value) || sku;
    const priceCop = Math.round(parseEleventaNumber(cellText(row.getCell(4).value)) ?? 0);
    const stock = Math.max(0, Math.floor(parseEleventaNumber(cellText(row.getCell(6).value)) ?? 0));
    const costCop = Math.round(parseEleventaNumber(cellText(row.getCell(3).value)) ?? 0);
    excelRows.push({ sku, name, priceCop, stock, costCop });
  });

  const skipped: Array<{ sku: string; reason: string }> = [];
  const added: SeedProduct[] = [];
  const costs = new Map<string, number>();

  for (const row of excelRows) {
    const key = row.sku.trim().toUpperCase();
    if (existingBySku.has(key)) continue;
    const reason = shouldSkipRow(row);
    if (reason) {
      skipped.push({ sku: row.sku, reason });
      continue;
    }
    const classified = classifyInventoryRow(row);
    if (!classified) {
      skipped.push({ sku: row.sku, reason: "sin clasificar" });
      continue;
    }
    classified.slug = uniquifySlug(classified.slug, usedSlugs);
    classified.image = PHOTO_NOT_FOUND;
    added.push(classified);
    if (row.costCop > 0) costs.set(key, row.costCop);
  }

  console.log(
    `[add-missing] Excel ${excelRows.length} filas · ya en seed ${existingBySku.size} · nuevos ${added.length} · saltados ${skipped.length}`
  );
  if (skipped.length) {
    for (const s of skipped) console.log(`  skip ${s.sku}: ${s.reason}`);
  }
  for (const p of added) {
    console.log(
      `  + [${p.onHand}] ${p.sku} → ${p.slug} · ${p.category}/${p.condition} · ${p.brand} · ${p.name}`
    );
  }

  if (dryRun) {
    console.log("[add-missing] dry-run: no se escribió nada");
    return;
  }

  // Assign local images only among NEW products (never reassign existing).
  const occupied = usedImagePaths(dump.products);
  const files = localFiles();
  const localAssign = assignUniqueProductImages(added, files);
  for (const p of added) {
    const candidate = localAssign.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
    if (candidate !== PHOTO_NOT_FOUND && !occupied.has(candidate.toLowerCase())) {
      p.image = candidate;
      occupied.add(candidate.toLowerCase());
    }
  }

  let fetched = 0;
  if (fetchImages) {
    const usedHashes = new Set<string>();
    for (const rel of files) {
      if (rel.startsWith("types/") || rel === "foto-no-encontrada.jpg") continue;
      const abs = path.join(productsDir, rel);
      if (!existsSync(abs)) continue;
      usedHashes.add(createHash("sha256").update(readFileSync(abs)).digest("hex"));
    }
    const targets = [...added]
      .filter((p) => p.image === PHOTO_NOT_FOUND)
      .sort((a, b) => b.onHand - a.onHand);
    console.log(`[add-missing] Buscando fotos para ${targets.length} SKUs nuevos…`);
    for (const [i, p] of targets.entries()) {
      const dest = await fetchPackshotFor(p, occupied, usedHashes);
      if (dest) {
        p.image = dest;
        fetched += 1;
      }
      if (i % 8 === 7 || i === targets.length - 1) {
        console.log(`[add-missing] fotos ${i + 1}/${targets.length} · descargadas ${fetched}`);
      }
    }
  }

  dump.products = [...dump.products, ...added];
  dump.productCount = dump.products.length;
  dump.source = `${dump.source ?? "catalog"} + ${path.basename(xlsxPath)} (add-missing ${added.length})`;
  dump.exportedAt = new Date().toISOString();
  dump.fetchedImages = Number(dump.fetchedImages ?? 0) + fetched;

  // Safety: existing products must be byte-identical.
  const afterExisting = JSON.stringify(dump.products.slice(0, dump.products.length - added.length));
  if (afterExisting !== existingSnapshot) {
    console.error("[add-missing] FAIL: se alteraron productos existentes — abortando escritura");
    process.exit(1);
  }

  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");
  console.log(
    `[add-missing] seed ${dump.products.length} (+${added.length}) · fotos nuevas ${fetched} · ${dumpPath}`
  );

  if (seedDb && added.length > 0) {
    await seedNewProducts(added, costs);
  } else if (seedDb) {
    console.log("[add-missing] nada nuevo para seed-db");
  }
}

main().catch((err) => {
  console.error("[add-missing]", err);
  process.exit(1);
});
