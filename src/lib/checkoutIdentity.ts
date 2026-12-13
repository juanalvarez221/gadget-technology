/**
 * Document identity helpers for checkout (pure. safe on client and server).
 * Colombian cédula: digits only after normalize.
 */

export function normalizeDocument(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 15);
}

export function isValidDocument(raw: string): boolean {
  const digits = normalizeDocument(raw);
  return digits.length >= 6 && digits.length <= 12;
}

/** Last 10 digits. resilient match for +57 / spacing differences. */
export function normalizePhoneDigits(dial: string, phone: string): string {
  return `${dial}${phone}`.replace(/\D/g, "").slice(-10);
}

export function phonesMatchStored(
  storedPhone: string | null | undefined,
  dial: string,
  phone: string
): boolean {
  if (!storedPhone) return false;
  const a = storedPhone.replace(/\D/g, "").slice(-10);
  const b = normalizePhoneDigits(dial, phone);
  return a.length >= 7 && b.length >= 7 && a === b;
}

export function formatDocumentDisplay(raw: string): string {
  const d = normalizeDocument(raw);
  if (d.length <= 3) return d;
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Profile returned after phone-gated unlock (safe for client autocomplete). */
export interface ReturningProfile {
  firstName: string;
  lastName: string;
  email: string;
  dial: string;
  phone: string;
  countryCode: string;
  region: string;
  city: string;
  address: string;
  address2: string;
  notes: string;
  orderCount: number;
}
