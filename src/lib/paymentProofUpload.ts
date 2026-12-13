/**
 * Constantes de upload de comprobantes (cliente + servidor).
 */

export const PAYMENT_PROOF_MAX_BYTES = 6 * 1024 * 1024;
export const PAYMENT_PROOF_RELATIVE_DIR = "payment-proofs";

export type PaymentProofKind = "jpeg" | "png" | "webp" | "pdf";

export function sniffPaymentProofKind(
  bytes: Uint8Array
): PaymentProofKind | null {
  if (bytes.length < 4) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length < 5) return null;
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
  // %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "pdf";
  }
  return null;
}

export function paymentProofExtension(kind: PaymentProofKind): string {
  if (kind === "jpeg") return "jpg";
  return kind;
}

export function paymentProofContentType(kind: PaymentProofKind): string {
  switch (kind) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "pdf":
      return "application/pdf";
  }
}

/** Filename opaco: reference-sanitized + nonce + ext. */
export function isSafePaymentProofFilename(filename: string): boolean {
  return /^[a-z0-9][a-z0-9._-]{0,120}\.(jpg|png|webp|pdf)$/i.test(filename);
}

export function publicPaymentProofPath(filename: string): string {
  return `/${PAYMENT_PROOF_RELATIVE_DIR}/${filename}`;
}
