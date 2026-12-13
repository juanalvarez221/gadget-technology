import {
  PRODUCT_UPLOAD_CLIENT_MAX_BYTES,
  PRODUCT_UPLOAD_MAX_BYTES,
} from "@/lib/productImageUpload";

const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

export class ProductPhotoTooLargeError extends Error {
  constructor(message?: string) {
    super(
      message ??
        `La foto pesa de más (máx ${Math.floor(PRODUCT_UPLOAD_CLIENT_MAX_BYTES / (1024 * 1024))} MB).`
    );
    this.name = "ProductPhotoTooLargeError";
  }
}

function fallbackOriginal(file: File): File {
  if (file.size > PRODUCT_UPLOAD_MAX_BYTES) {
    throw new ProductPhotoTooLargeError(
      "No se pudo comprimir esta foto. Convertí a JPG de menos de 4 MB (en iPhone: JPG, no HEIC)."
    );
  }
  return file;
}

/**
 * Resize/re-encode in the browser so Server Actions stay under the body limit
 * and phone photos (often 5–10 MB) actually save.
 */
export async function compressProductPhoto(file: File): Promise<File> {
  if (file.size > PRODUCT_UPLOAD_CLIENT_MAX_BYTES) {
    throw new ProductPhotoTooLargeError();
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return fallbackOriginal(file);
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob || blob.size === 0) return fallbackOriginal(file);
    const stem = file.name.replace(/\.[^.]+$/, "") || "producto";
    return new File([blob], `${stem}.jpg`, { type: "image/jpeg" });
  } catch (error) {
    if (error instanceof ProductPhotoTooLargeError) throw error;
    return fallbackOriginal(file);
  }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("No se pudo leer la foto."));
    };
    reader.onerror = () => reject(new Error("No se pudo leer la foto."));
    reader.readAsDataURL(file);
  });
}
