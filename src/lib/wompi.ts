import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Wompi checkout helpers.
 *
 * Signatures follow the documented algorithm (SHA-256 over an ordered
 * concatenation), not HMAC:
 * - Integrity: `<reference><amountInCents><currency>[<expirationTime>]<integritySecret>`
 * - Events:    `<...signature.properties values><timestamp><eventsSecret>`
 *
 * https://docs.wompi.co/docs/colombia/widget-checkout-web/
 * https://docs.wompi.co/docs/colombia/eventos/
 *
 * Both secrets are server-only. Only the public key may reach the browser.
 */

export const WOMPI_CHECKOUT_URL = "https://checkout.wompi.co/p/";
export const WOMPI_CURRENCY = "COP";

export interface WompiIntegrityInput {
  reference: string;
  amountInCents: number;
  currency: string;
  integritySecret: string;
  /** ISO-8601 expiration, only when the transaction declares one. */
  expirationTime?: string;
}

export interface WompiEventSignature {
  properties: string[];
  checksum: string;
}

export interface WompiEventBody {
  event: string;
  data: Record<string, unknown>;
  signature: WompiEventSignature;
  timestamp: number;
  sent_at?: string;
  environment?: string;
}

export function getWompiPublicKey() {
  return process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY?.trim() || "";
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Integrity signature for the checkout / transactions API.
 * The amount must be an integer number of cents computed on the server.
 */
export function createWompiIntegritySignature({
  reference,
  amountInCents,
  currency,
  integritySecret,
  expirationTime,
}: WompiIntegrityInput): string {
  if (!Number.isInteger(amountInCents) || amountInCents < 0) {
    throw new Error("amountInCents must be a non-negative integer");
  }
  if (!reference) throw new Error("reference is required");
  if (!currency) throw new Error("currency is required");
  if (!integritySecret) throw new Error("integritySecret is required");

  const parts = [
    reference,
    String(amountInCents),
    currency,
    ...(expirationTime ? [expirationTime] : []),
    integritySecret,
  ];
  return sha256Hex(parts.join(""));
}

/** Resolves a dotted path (`transaction.amount_in_cents`) inside the event data. */
export function resolveEventProperty(
  data: Record<string, unknown>,
  path: string
): string {
  const value = path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as object)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, data);

  if (value === undefined || value === null) return "";
  return String(value);
}

/**
 * Recomputes the event checksum. `properties` is read from the event body —
 * Wompi may change it over time, so it must never be hardcoded.
 */
export function computeWompiEventChecksum(
  event: Pick<WompiEventBody, "data" | "signature" | "timestamp">,
  eventsSecret: string
): string {
  if (!eventsSecret) throw new Error("eventsSecret is required");
  const concatenated = event.signature.properties
    .map((property) => resolveEventProperty(event.data, property))
    .join("");
  return sha256Hex(`${concatenated}${event.timestamp}${eventsSecret}`);
}

/** Constant-time comparison of two hex checksums, case-insensitive. */
export function checksumsMatch(a: string, b: string): boolean {
  const left = Buffer.from(a.trim().toLowerCase(), "utf8");
  const right = Buffer.from(b.trim().toLowerCase(), "utf8");
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyWompiEventSignature(
  event: Pick<WompiEventBody, "data" | "signature" | "timestamp">,
  eventsSecret: string
): boolean {
  try {
    return checksumsMatch(
      computeWompiEventChecksum(event, eventsSecret),
      event.signature.checksum
    );
  } catch {
    return false;
  }
}

/** Structural validation of a webhook body before any signature work. */
export function parseWompiEventBody(raw: unknown): WompiEventBody | null {
  if (!raw || typeof raw !== "object") return null;
  const body = raw as Record<string, unknown>;

  if (typeof body.event !== "string" || body.event.length === 0) return null;
  if (!body.data || typeof body.data !== "object") return null;
  if (typeof body.timestamp !== "number" || !Number.isFinite(body.timestamp)) {
    return null;
  }

  const signature = body.signature;
  if (!signature || typeof signature !== "object") return null;
  const sig = signature as Record<string, unknown>;
  if (!Array.isArray(sig.properties)) return null;
  if (!sig.properties.every((p): p is string => typeof p === "string")) return null;
  if (typeof sig.checksum !== "string" || sig.checksum.length === 0) return null;

  return {
    event: body.event,
    data: body.data as Record<string, unknown>,
    signature: { properties: sig.properties, checksum: sig.checksum },
    timestamp: body.timestamp,
    sent_at: typeof body.sent_at === "string" ? body.sent_at : undefined,
    environment:
      typeof body.environment === "string" ? body.environment : undefined,
  };
}

export interface WompiCheckoutParams {
  publicKey: string;
  currency: string;
  amountInCents: number;
  reference: string;
  signature: string;
  redirectUrl?: string;
  customerEmail?: string;
  expirationTime?: string;
}

/**
 * Builds the signed Checkout Web URL. Returns `null` when the public key is
 * missing so callers can fall back to the WhatsApp path.
 */
export function buildWompiCheckoutUrl(params: WompiCheckoutParams): string | null {
  if (!params.publicKey) return null;

  const url = new URL(WOMPI_CHECKOUT_URL);
  url.searchParams.set("public-key", params.publicKey);
  url.searchParams.set("currency", params.currency);
  url.searchParams.set("amount-in-cents", String(params.amountInCents));
  url.searchParams.set("reference", params.reference);
  url.searchParams.set("signature:integrity", params.signature);
  if (params.redirectUrl) url.searchParams.set("redirect-url", params.redirectUrl);
  if (params.customerEmail) {
    url.searchParams.set("customer-data:email", params.customerEmail);
  }
  if (params.expirationTime) {
    url.searchParams.set("expiration-time", params.expirationTime);
  }
  return url.toString();
}

/** COP is stored as integer pesos; Wompi expects cents. */
export function copToCents(amountCop: number): number {
  if (!Number.isInteger(amountCop) || amountCop < 0) {
    throw new Error("amountCop must be a non-negative integer");
  }
  return amountCop * 100;
}
