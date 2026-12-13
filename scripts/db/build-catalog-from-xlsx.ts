/**
 * Rebuild catalog-seed.json from an Eleventa Excel export.
 * Usage:
 *   npx tsx scripts/db/build-catalog-from-xlsx.ts "<ruta>/inventario.xlsx"
 */
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { parseEleventaNumber } from "../../src/modules/inventory/eleventaParse";
import {
  classifyInventoryRow,
  STOREFRONT_CATEGORIES,
  type ClassifiedProduct,
  type InventorySourceRow,
} from "../../src/lib/catalog/inventoryClassify";
import { assignUniqueProductImages, PHOTO_NOT_FOUND } from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");
const xlsxPath = process.argv[2] ?? path.join(
  process.env.USERPROFILE ?? "",
  "Desktop",
  "INVENTARIO 12 AGO V2.xlsx"
);
const fetchImages = process.argv.includes("--fetch-images");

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

async function searchWikimedia(brand: string, name: string): Promise<string | null> {
  const tokens = name
    .split(/\s+/)
    .filter((t) => /^[A-Za-z0-9-]{2,}$/.test(t) && t.length <= 16)
    .slice(0, 4);
  const query = [brand, ...tokens].join(" ").slice(0, 80);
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
      headers: {
        "User-Agent": "GadgetTechnologyCatalog/1.0 (storefront packshots)",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              mime?: string;
              thumburl?: string;
              url?: string;
            }>;
          }
        >;
      };
    };
    const brandNeedle = brand.toLowerCase();
    const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => {
      const at = (a.title ?? "").toLowerCase();
      const bt = (b.title ?? "").toLowerCase();
      const as = at.includes(brandNeedle) ? 1 : 0;
      const bs = bt.includes(brandNeedle) ? 1 : 0;
      return bs - as;
    });
    for (const page of pages) {
      const title = (page.title ?? "").toLowerCase();
      if (/\.(svg|gif|webm|mpg|mpeg|ogv)$/i.test(title)) continue;
      if (brandNeedle.length >= 3 && !title.includes(brandNeedle)) continue;
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !info.mime.startsWith("image/")) continue;
      const href = (info.thumburl || info.url || "").split("?")[0];
      if (href.startsWith("https://upload.wikimedia.org/")) return href;
    }
  } catch {
    return null;
  }
  return null;
}

async function searchOpenverse(query: string): Promise<string | null> {
  const url = new URL("https://api.openverse.org/v1/images/");
  url.searchParams.set("q", `${query} white background`);
  url.searchParams.set("page_size", "5");
  url.searchParams.set("license_type", "commercial");
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "GadgetTechnologyCatalog/1.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: Array<{ url?: string; thumbnail?: string }>;
    };
    const hit = data.results?.find((r) => r.url?.startsWith("https://"));
    return hit?.url ?? null;
  } catch {
    return null;
  }
}

async function downloadImage(url: string, destAbs: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "GadgetTechnologyCatalog/1.0 (catalog packshots)" },
      signal: AbortSignal.timeout(20_000),
      redirect: "follow",
    });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    if (type && !type.startsWith("image/")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 8_000) return false;
    writeFileSync(destAbs, buf);
    return existsSync(destAbs);
  } catch {
    return false;
  }
}

function shouldFetchRemote(p: ClassifiedProduct): boolean {
  const known = new Set([
    "Logitech",
    "HP",
    "Acer",
    "Dell",
    "Lenovo",
    "Asus",
    "MSI",
    "Samsung",
    "Kingston",
    "ADATA",
    "LG",
    "JBL",
    "Intel",
    "AMD",
    "NVIDIA",
    "Microsoft",
    "Apple",
    "Xiaomi",
    "Epson",
    "Corsair",
    "Razer",
    "HyperX",
  ]);
  if (!known.has(p.brand)) return false;
  return p.onHand > 0 || ["portatiles", "tablets", "monitores", "mouses"].includes(p.category);
}

async function main() {
  if (!existsSync(xlsxPath)) {
    console.error(`[build-catalog] No encuentro el Excel: ${xlsxPath}`);
    process.exit(1);
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const ws = wb.worksheets[0];
  if (!ws) {
    console.error("[build-catalog] El libro no tiene hojas.");
    process.exit(1);
  }

  const rows: InventorySourceRow[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const sku = cellText(row.getCell(1).value);
    const name = cellText(row.getCell(2).value);
    const price = parseEleventaNumber(cellText(row.getCell(4).value)) ?? 0;
    const stock = Math.max(0, Math.floor(parseEleventaNumber(cellText(row.getCell(6).value)) ?? 0));
    if (!sku) return;
    rows.push({ sku, name: name || sku, priceCop: Math.round(price), stock });
  });

  const usedSlugs = new Set<string>();
  const products: ClassifiedProduct[] = [];
  let skipped = 0;
  for (const row of rows) {
    const classified = classifyInventoryRow(row);
    if (!classified) {
      skipped += 1;
      continue;
    }
    classified.slug = uniquifySlug(classified.slug, usedSlugs);
    products.push(classified);
  }

  const files = localFiles();
  const assigned = assignUniqueProductImages(products, files);
  let matchedLocal = 0;
  for (const p of products) {
    p.image = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
    if (p.image !== PHOTO_NOT_FOUND) matchedLocal += 1;
  }

  let fetched = 0;
  const FETCH_LIMIT = 80;
  if (fetchImages) {
    const targets = products
      .filter(shouldFetchRemote)
      .sort((a, b) => b.onHand - a.onHand)
      .slice(0, FETCH_LIMIT);
    console.log(`[build-catalog] Buscando packshots para ${targets.length} SKUs…`);
    for (const p of targets) {
      const destRel = `/products/${p.slug}.jpg`;
      const destAbs = path.join(root, "public", destRel.replace(/^\//, ""));
      if (existsSync(destAbs)) {
        p.image = destRel;
        continue;
      }
      const query = `${p.brand} ${p.name}`.slice(0, 120);
      const remote =
        (await searchWikimedia(p.brand, p.name)) ?? (await searchOpenverse(query));
      if (!remote) continue;
      const ok = await downloadImage(remote, destAbs);
      if (ok) {
        p.image = destRel;
        fetched += 1;
        files.push(`${p.slug}.jpg`);
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  const dump = {
    exportedAt: new Date().toISOString(),
    source: path.basename(xlsxPath),
    productCount: products.length,
    skipped,
    matchedLocal,
    fetchedImages: fetched,
    categories: STOREFRONT_CATEGORIES,
    products: products.map((p) => ({
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      category: p.category,
      condition: p.condition,
      price: p.price,
      onHand: p.onHand,
      supplierOrderable: true,
      usageProfile: p.usageProfile,
      certainty: p.certainty,
      certaintyProfile: p.certaintyProfile,
      verdict: p.verdict,
      variant: p.variant,
      forWho: p.forWho,
      notForWho: p.notForWho,
      specsHighlight: p.specsHighlight,
      filterSpecs: p.filterSpecs,
      image: p.image,
    })),
  };

  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");

  const inStock = products.filter((p) => p.onHand > 0).length;
  const byCat: Record<string, number> = {};
  for (const p of products) byCat[p.category] = (byCat[p.category] ?? 0) + 1;
  console.log(
    `[build-catalog] ${products.length} productos (saltados ${skipped}) · con stock ${inStock} · resto ${products.length - inStock}`
  );
  console.log("[build-catalog] categorías", byCat);
  console.log(`[build-catalog] fotos locales ${matchedLocal} · descargadas ${fetched}`);
  console.log(`[build-catalog] escrito ${dumpPath}`);
}

main().catch((err) => {
  console.error("[build-catalog]", err);
  process.exit(1);
});
