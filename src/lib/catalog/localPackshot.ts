import "server-only";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { isMissingProductPhoto } from "@/lib/productImages";
import {
  PHOTO_NOT_FOUND,
  isSharedCatalogImage,
  pickProductImage,
} from "@/lib/catalog/productVisualType";

const MIN_BYTES = 5000;
const EXTS = /\.(jpe?g|png|webp)$/i;

let cache: { at: number; files: string[] } | null = null;

function productsDir(): string {
  return join(process.cwd(), "public", "products");
}

function listDirFiles(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const lower = name.toLowerCase();
    if (!EXTS.test(lower)) continue;
    if (lower === "foto-no-encontrada.jpg" || lower === "placeholder.jpg") {
      continue;
    }
    const full = join(dir, name);
    try {
      const st = statSync(full);
      if (!st.isFile() || st.size < MIN_BYTES) continue;
      out.push(`${prefix}${name}`);
    } catch {
      // Skip unreadable entries instead of failing the catalog read.
    }
  }
  return out;
}

/** Packshots on disk under public/products (slug files + gtin/). */
export function listLocalProductFiles(): string[] {
  const ttl = process.env.NODE_ENV === "production" ? 60_000 : 5_000;
  const now = Date.now();
  if (cache && now - cache.at < ttl) return cache.files;

  const dir = productsDir();
  const files = [
    ...listDirFiles(dir),
    ...listDirFiles(join(dir, "gtin"), "gtin/"),
  ];
  cache = { at: now, files };
  return files;
}

/**
 * If the SKU has a unique official file on disk, return that URL.
 * Never returns the shared placeholder or type stand-ins.
 */
export function resolveLocalPackshot(product: {
  slug: string;
  sku?: string | null;
  name?: string;
  brand?: string;
  category?: string;
}): string | null {
  const picked = pickProductImage(
    {
      slug: product.slug,
      sku: product.sku ?? undefined,
      name: product.name ?? product.slug,
      brand: product.brand ?? "",
      category: product.category ?? "",
    },
    listLocalProductFiles()
  );
  if (!picked || picked === PHOTO_NOT_FOUND || isSharedCatalogImage(picked)) {
    return null;
  }
  return picked;
}

/** Keep admin uploads; fill only empty / placeholder / type images. */
export function fillMissingProductImage<T extends {
  slug: string;
  sku?: string | null;
  name?: string;
  brand?: string;
  category?: string;
  image: string;
}>(product: T): T {
  if (!isMissingProductPhoto(product.image)) return product;
  const local = resolveLocalPackshot(product);
  if (!local) return product;
  return { ...product, image: local };
}
