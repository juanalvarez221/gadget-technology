import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  PAYMENT_PROOF_MAX_BYTES,
  PAYMENT_PROOF_RELATIVE_DIR,
  isSafePaymentProofFilename,
  paymentProofContentType,
  paymentProofExtension,
  publicPaymentProofPath,
  sniffPaymentProofKind,
} from "@/lib/paymentProofUpload";

/**
 * Comprobantes de transferencia: datos personales y bancarios.
 *
 * Se guardan FUERA de `public/` (Next sirve como estático lo que haya ahí al
 * arrancar). Solo ops los lee, por `/api/admin/payment-proofs/[filename]`.
 */

export type SavePaymentProofResult =
  | { ok: true; url: string; filename: string; sha256: string }
  | { ok: false; message: string };

export function paymentProofsAbsoluteDir(): string {
  const fromEnv = process.env.PAYMENT_PROOF_UPLOAD_DIR?.trim();
  if (fromEnv) return fromEnv;
  return path.join(process.cwd(), "storage", PAYMENT_PROOF_RELATIVE_DIR);
}

/** Ubicación anterior (dentro de public/). Solo lectura, para comprobantes viejos. */
function legacyPaymentProofsDir(): string {
  return path.join(process.cwd(), "public", PAYMENT_PROOF_RELATIVE_DIR);
}

function sanitizeReferenceStem(reference: string): string {
  return (
    reference
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "order"
  );
}

export async function savePaymentProofFile(
  file: File,
  reference: string
): Promise<SavePaymentProofResult> {
  if (file.size <= 0) {
    return { ok: false, message: "Archivo vacío" };
  }
  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    return {
      ok: false,
      message: `El comprobante no puede superar ${Math.floor(PAYMENT_PROOF_MAX_BYTES / (1024 * 1024))} MB`,
    };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength > PAYMENT_PROOF_MAX_BYTES) {
    return { ok: false, message: "El comprobante es demasiado grande" };
  }
  const kind = sniffPaymentProofKind(buffer);
  if (!kind) {
    return {
      ok: false,
      message: "Formato no válido. Usá JPG, PNG, WebP o PDF.",
    };
  }

  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const ext = paymentProofExtension(kind);
  // Nombre no adivinable: la referencia sola no alcanza para llegar al archivo.
  const nonce = randomBytes(12).toString("hex");
  const filename = `${sanitizeReferenceStem(reference)}-${nonce}.${ext}`;
  const dir = paymentProofsAbsoluteDir();
  await mkdir(dir, { recursive: true, mode: 0o750 });
  await writeFile(path.join(dir, filename), buffer, { mode: 0o640, flag: "wx" });

  return {
    ok: true,
    url: publicPaymentProofPath(filename),
    filename,
    sha256,
  };
}

/** Lee un comprobante para ops. null si el nombre no es seguro o no existe. */
export async function readPaymentProofFile(
  filename: string
): Promise<Buffer | null> {
  if (!isSafePaymentProofFilename(filename)) return null;
  for (const dir of [paymentProofsAbsoluteDir(), legacyPaymentProofsDir()]) {
    const dest = path.resolve(dir, filename);
    // Defensa extra contra path traversal aunque el regex ya lo impide.
    if (path.dirname(dest) !== path.resolve(dir)) continue;
    try {
      const info = await stat(dest);
      if (!info.isFile()) continue;
      return await readFile(dest);
    } catch {
      // Probar la siguiente ubicación.
    }
  }
  return null;
}

export { paymentProofContentType };
