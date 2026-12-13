import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  PRODUCT_GALLERY_MAX_NEW,
  PRODUCT_UPLOAD_MAX_BYTES,
  PRODUCT_UPLOAD_RELATIVE_DIR,
  publicUploadPath,
  sniffImageKind,
  uniqueUploadStem,
} from "@/lib/productImageUpload";

export type SaveProductImageResult =
  | { ok: true; url: string }
  | { ok: false; reason: "none" }
  | { ok: false; reason: "invalid"; message: string };

export function uploadsAbsoluteDir(): string {
  const fromEnv = process.env.PRODUCT_UPLOAD_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), "public", ...PRODUCT_UPLOAD_RELATIVE_DIR.split("/"));
}

function readFileFromForm(value: FormDataEntryValue | null): File | null {
  if (!value || typeof value !== "object" || !("arrayBuffer" in value)) {
    return null;
  }
  const file = value as File;
  if (file.size <= 0) return null;
  return file;
}

function readPastedDataUrl(formData: FormData): File | null {
  const raw = String(formData.get("imageFileB64") ?? "").trim();
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/.exec(
    raw
  );
  if (!match?.[1]) return null;
  const buffer = Buffer.from(match[1].replace(/\s/g, ""), "base64");
  if (buffer.byteLength <= 0) return null;
  return new File([buffer], "paste.jpg", { type: "image/jpeg" });
}

/**
 * Persist a pasted/uploaded packshot as JPEG under /products/uploads/{slug}-{id}.jpg.
 * Returns `none` when the form had no file (caller keeps the existing URL).
 */
export async function saveProductImageFromFormData(
  formData: FormData,
  stemSource: string
): Promise<SaveProductImageResult> {
  const file =
    readFileFromForm(formData.get("imageFile")) ?? readPastedDataUrl(formData);
  if (!file) return { ok: false, reason: "none" };
  return saveImageFile(file, stemSource);
}

/** Extra gallery files from `galleryFiles` (optional; empty is ok). */
export async function saveGalleryImagesFromFormData(
  formData: FormData,
  stemSource: string
): Promise<{ ok: true; urls: string[] } | { ok: false; message: string }> {
  const files = formData
    .getAll("galleryFiles")
    .map((value) => readFileFromForm(value))
    .filter((file): file is File => file !== null);

  if (files.length === 0) return { ok: true, urls: [] };
  if (files.length > PRODUCT_GALLERY_MAX_NEW) {
    return {
      ok: false,
      message: `Máximo ${PRODUCT_GALLERY_MAX_NEW} fotos extra por guardado.`,
    };
  }

  const urls: string[] = [];
  for (let i = 0; i < files.length; i += 1) {
    const saved = await saveImageFile(files[i]!, `${stemSource}-g${i + 1}`);
    if (!saved.ok) {
      return {
        ok: false,
        message:
          saved.reason === "invalid"
            ? saved.message
            : "No se pudo guardar una foto extra.",
      };
    }
    urls.push(saved.url);
  }
  return { ok: true, urls };
}

const REMOTE_FETCH_MS = 8_000;

function isAllowedRemoteImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local")) return false;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
    if (host.includes(":")) return false;
    return host.includes(".");
  } catch {
    return false;
  }
}

/** Download an IA/enrich HTTPS packshot and store it locally. */
export async function persistRemoteProductImage(
  url: string,
  stemSource: string
): Promise<SaveProductImageResult> {
  if (!isAllowedRemoteImageUrl(url)) {
    return {
      ok: false,
      reason: "invalid",
      message: "La foto remota no es una URL HTTPS válida. Subí el archivo.",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_FETCH_MS);
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { Accept: "image/*" },
    });
    clearTimeout(timer);
    if (!response.ok) {
      return {
        ok: false,
        reason: "invalid",
        message: "No se pudo bajar la foto remota. Subí un archivo.",
      };
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > PRODUCT_UPLOAD_MAX_BYTES) {
      return {
        ok: false,
        reason: "invalid",
        message: `La foto pesa de más (máx ${Math.floor(PRODUCT_UPLOAD_MAX_BYTES / (1024 * 1024))} MB).`,
      };
    }
    return persistJpeg(buffer, uniqueUploadStem(stemSource));
  } catch {
    return {
      ok: false,
      reason: "invalid",
      message: "No se pudo bajar la foto remota. Subí un archivo.",
    };
  }
}

async function saveImageFile(
  file: File,
  stemSource: string
): Promise<SaveProductImageResult> {
  if (file.size > PRODUCT_UPLOAD_MAX_BYTES) {
    return {
      ok: false,
      reason: "invalid",
      message: `La foto pesa de más (máx ${Math.floor(PRODUCT_UPLOAD_MAX_BYTES / (1024 * 1024))} MB).`,
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniffImageKind(buffer);
  if (!kind) {
    return {
      ok: false,
      reason: "invalid",
      message: "Solo JPG, PNG, WebP o HEIC.",
    };
  }

  return persistJpeg(buffer, uniqueUploadStem(stemSource), kind === "heif");
}

async function persistJpeg(
  buffer: Buffer,
  stem: string,
  fromHeif = false
): Promise<SaveProductImageResult> {
  try {
    const jpeg = await sharp(buffer, { failOn: "error" })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();

    const dir = uploadsAbsoluteDir();
    await mkdir(dir, { recursive: true });
    const dest = path.join(dir, `${stem}.jpg`);
    await writeFile(dest, jpeg);
    return { ok: true, url: publicUploadPath(stem) };
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "";
    return {
      ok: false,
      reason: "invalid",
      message:
        code === "EACCES" || code === "EROFS"
          ? "El servidor no pudo guardar la foto. Revisá el volumen de packshots."
          : fromHeif
            ? "Esta foto HEIC no se pudo procesar. Convertí a JPG e intentá de nuevo."
            : "No se pudo procesar la imagen. Probá otro archivo JPG o PNG.",
    };
  }
}
