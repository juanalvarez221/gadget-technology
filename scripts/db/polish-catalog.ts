/**
 * Ortografía de vitrina + fotos únicas (oficial o “Foto no encontrada”).
 * Uso: npx tsx scripts/db/polish-catalog.ts
 */
import { existsSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  polishCustomerCopy,
  polishProductName,
  polishVerdict,
} from "../../src/lib/catalog/polishProductName";
import {
  assignUniqueProductImages,
  PHOTO_NOT_FOUND,
} from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");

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

function polishText(value: unknown, displayName: string, previousName: string): unknown {
  if (typeof value === "string") return polishCustomerCopy(value, displayName, previousName);
  if (Array.isArray(value)) {
    return value.map((item) => polishText(item, displayName, previousName));
  }
  return value;
}

function main() {
  if (!existsSync(dumpPath)) {
    console.error(`[polish-catalog] Falta ${dumpPath}`);
    process.exit(1);
  }

  const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as {
    products: Array<{
      slug: string;
      sku?: string | null;
      name: string;
      brand: string;
      category: string;
      onHand?: number;
      image: string;
      verdict?: string;
      certaintyProfile?: string;
      forWho?: string[];
      notForWho?: string[];
      specsHighlight?: string[];
      [key: string]: unknown;
    }>;
    [key: string]: unknown;
  };

  const files = localFiles();
  let namesChanged = 0;
  for (const p of dump.products) {
    const previous = p.name;
    const next = polishProductName(previous);
    if (next !== previous) namesChanged += 1;
    p.name = next;
    p.verdict = polishVerdict(p.verdict ?? "", next, previous);
    p.certaintyProfile = String(polishText(p.certaintyProfile ?? "", next, previous));
    p.forWho = (p.forWho ?? []).map((line) => polishCustomerCopy(line, next, previous));
    p.notForWho = (p.notForWho ?? []).map((line) => polishCustomerCopy(line, next, previous));
    p.specsHighlight = (p.specsHighlight ?? []).map((line) =>
      polishCustomerCopy(line, next, previous)
    );
  }

  const assigned = assignUniqueProductImages(dump.products, files);
  let imagesChanged = 0;
  for (const p of dump.products) {
    const next = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
    if (p.image !== next) imagesChanged += 1;
    p.image = next;
  }

  dump.polishedAt = new Date().toISOString();
  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");

  const used = new Map<string, number>();
  for (const p of dump.products) {
    if (p.image === PHOTO_NOT_FOUND) continue;
    used.set(p.image, (used.get(p.image) ?? 0) + 1);
  }
  const duplicates = [...used.entries()].filter(([, n]) => n > 1);

  console.log(
    `[polish-catalog] ${dump.products.length} productos · nombres ${namesChanged} · fotos ${imagesChanged}`
  );
  console.log(
    `[polish-catalog] oficiales únicas ${assigned.uniqueOfficial} · foto no encontrada ${assigned.placeholder}`
  );
  if (duplicates.length) {
    console.error("[polish-catalog] FAIL fotos duplicadas", duplicates.slice(0, 10));
    process.exit(1);
  }
}

main();
