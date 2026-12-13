/**
 * Packshots oficiales por GTIN/EAN/UPC (Icecat + UPCItemDB).
 * Uso: npx tsx scripts/db/fetch-gtin-packshots.ts
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  extractGtins,
  assignUniqueProductImages,
  PHOTO_NOT_FOUND,
} from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");
const gtinDir = path.join(productsDir, "gtin");
const cachePath = path.join(root, "scripts/db/gtin-packshot-cache.json");
const UA = "GadgetTechnologyCatalog/1.0 (gtin packshots)";

interface CacheRow {
  ean: string;
  source: "icecat" | "upcitemdb" | "none";
  title?: string;
  imageUrl?: string;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadCache(): Map<string, CacheRow> {
  if (!existsSync(cachePath)) return new Map();
  const rows = JSON.parse(readFileSync(cachePath, "utf8")) as CacheRow[];
  return new Map(rows.map((r) => [r.ean, r]));
}

function saveCache(cache: Map<string, CacheRow>) {
  writeFileSync(cachePath, JSON.stringify([...cache.values()], null, 2), "utf8");
}

function listProductFiles(): string[] {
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

async function download(url: string, destAbs: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("html") || type.includes("svg")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 8_000) return false;
    writeFileSync(destAbs, buf);
    return true;
  } catch {
    return false;
  }
}

async function lookupIcecat(ean: string): Promise<{ title?: string; imageUrl?: string } | null> {
  const url = `https://live.icecat.biz/api/?UserName=openIcecat-live&Language=en&GTIN=${ean}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    data?: {
      GeneralInfo?: { Title?: string; Brand?: string };
      Image?: { HighPic?: string; Pic500x500?: string };
      Gallery?: Array<{ Pic?: string; IsMain?: string }>;
    };
  };
  const imageUrl =
    data.data?.Image?.HighPic ||
    data.data?.Gallery?.find((g) => g.IsMain === "Y")?.Pic ||
    data.data?.Gallery?.[0]?.Pic ||
    data.data?.Image?.Pic500x500;
  if (!imageUrl?.startsWith("https://images.icecat.biz/")) return null;
  return { title: data.data?.GeneralInfo?.Title, imageUrl };
}

async function lookupUpcitemdb(ean: string): Promise<{ title?: string; imageUrl?: string } | null> {
  const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${ean}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    items?: Array<{ title?: string; images?: string[] }>;
  };
  const item = data.items?.[0];
  const imageUrl = item?.images?.find((u) => u.startsWith("https://"));
  if (!imageUrl) return null;
  return { title: item?.title, imageUrl };
}

async function main() {
  if (!existsSync(dumpPath)) {
    console.error("[gtin] Falta catalog-seed.json");
    process.exit(1);
  }
  mkdirSync(gtinDir, { recursive: true });
  const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as {
    products: Array<{
      slug: string;
      sku?: string | null;
      name: string;
      brand: string;
      category: string;
      image: string;
      onHand?: number;
    }>;
  };

  const eanToProducts = new Map<string, typeof dump.products>();
  for (const p of dump.products) {
    for (const ean of extractGtins(p)) {
      const list = eanToProducts.get(ean) ?? [];
      list.push(p);
      eanToProducts.set(ean, list);
    }
  }
  const eans = [...eanToProducts.keys()].sort((a, b) => {
    const as = Math.max(0, ...(eanToProducts.get(a) ?? []).map((p) => p.onHand ?? 0));
    const bs = Math.max(0, ...(eanToProducts.get(b) ?? []).map((p) => p.onHand ?? 0));
    return bs - as;
  });
  console.log(`[gtin] ${eans.length} códigos únicos · ${dump.products.length} productos`);

  const cache = loadCache();
  let icecatHits = 0;
  let upcHits = 0;
  let downloaded = 0;
  let upcCalls = 0;
  const UPC_LIMIT = 80;

  for (const [i, ean] of eans.entries()) {
    const dest = path.join(gtinDir, `${ean}.jpg`);
    if (existsSync(dest) && statSync(dest).size > 8_000) {
      if (!cache.has(ean)) cache.set(ean, { ean, source: "icecat" });
      continue;
    }

    let row = cache.get(ean);
    if (!row || (row.source === "none" && !row.imageUrl)) {
      const ice = await lookupIcecat(ean);
      await sleep(180);
      if (ice?.imageUrl) {
        row = { ean, source: "icecat", title: ice.title, imageUrl: ice.imageUrl };
        icecatHits += 1;
      } else if (upcCalls < UPC_LIMIT) {
        const upc = await lookupUpcitemdb(ean);
        upcCalls += 1;
        await sleep(220);
        if (upc?.imageUrl) {
          row = { ean, source: "upcitemdb", title: upc.title, imageUrl: upc.imageUrl };
          upcHits += 1;
        } else {
          row = { ean, source: "none" };
        }
      } else {
        row = { ean, source: "none" };
      }
      cache.set(ean, row);
    }

    if (row.imageUrl) {
      const ok = await download(row.imageUrl, dest);
      if (ok) downloaded += 1;
      else row.source = "none";
    }

    if (i % 25 === 24) {
      saveCache(cache);
      console.log(`[gtin] ${i + 1}/${eans.length} · icecat ${icecatHits} · upc ${upcHits} · files ${downloaded}`);
    }
  }
  saveCache(cache);

  const files = listProductFiles();
  const assigned = assignUniqueProductImages(dump.products, files);
  let assignedCount = 0;
  for (const p of dump.products) {
    const next = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
    if (p.image !== next) assignedCount += 1;
    p.image = next;
  }
  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");

  const gtinFiles = existsSync(gtinDir)
    ? readdirSync(gtinDir).filter((f) => f.endsWith(".jpg")).length
    : 0;
  console.log(
    `[gtin] fotos ${gtinFiles} · icecat ${icecatHits} · upc ${upcHits} · seed actualizado ${assignedCount}`
  );
}

main().catch((err) => {
  console.error("[gtin]", err);
  process.exit(1);
});
