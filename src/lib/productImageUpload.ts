import { slugify } from "@/modules/admin/catalog/catalogSchemas";

/** Admin packshot uploads live under public/products/uploads. */
export const PRODUCT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
/** Phone photos before client compression (iPhone HEIC/JPEG). */
export const PRODUCT_UPLOAD_CLIENT_MAX_BYTES = 12 * 1024 * 1024;
export const PRODUCT_UPLOAD_RELATIVE_DIR = "products/uploads";
/** Extra angles besides the primary packshot (storefront gallery). */
export const PRODUCT_GALLERY_MAX_NEW = 3;
export const PRODUCT_GALLERY_MAX_TOTAL = 8;

export type SniffedImageKind = "jpeg" | "png" | "webp" | "heif";

const RESERVED_SLUGS = new Set(["foto-no-encontrada", "types"]);
const HEIF_BRANDS = new Set(["heic", "heix", "heif", "mif1", "msf1"]);

export function sniffImageKind(bytes: Uint8Array): SniffedImageKind | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
  if (riff === "RIFF" && webp === "WEBP") return "webp";
  const ftyp = String.fromCharCode(bytes[4]!, bytes[5]!, bytes[6]!, bytes[7]!);
  if (ftyp === "ftyp") {
    const brand = String.fromCharCode(
      bytes[8]!,
      bytes[9]!,
      bytes[10]!,
      bytes[11]!
    ).toLowerCase();
    if (HEIF_BRANDS.has(brand)) return "heif";
  }
  return null;
}

/** Safe kebab filename stem for a product slug/name. */
export function sanitizeUploadStem(raw: string): string {
  let stem = slugify(raw) || "producto";
  if (RESERVED_SLUGS.has(stem) || stem.startsWith("types-")) {
    stem = `sku-${stem}`.slice(0, 80);
  }
  return stem.slice(0, 80);
}

/** Unique stem so overwrites do not poison the Next image cache. */
export function uniqueUploadStem(raw: string): string {
  const base = sanitizeUploadStem(raw).slice(0, 64);
  const nonce = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${base}-${nonce}`.slice(0, 80);
}

export function publicUploadPath(stem: string): string {
  return `/${PRODUCT_UPLOAD_RELATIVE_DIR}/${sanitizeUploadStem(stem)}.jpg`;
}

/** Drop cache-busting query/hash so next/image can optimize local uploads. */
export function stripImageQuery(url: string): string {
  const trimmed = url.trim();
  const cut = trimmed.search(/[?#]/);
  return cut === -1 ? trimmed : trimmed.slice(0, cut);
}

/** JPEG we wrote ourselves. reject path traversal on the download route. */
export function isSafeUploadFilename(filename: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,79}\.jpg$/.test(filename);
}
