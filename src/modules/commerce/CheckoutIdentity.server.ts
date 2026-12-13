import "server-only";
import { dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  normalizeDocument,
  phonesMatchStored,
  type ReturningProfile,
} from "@/lib/checkoutIdentity";

export type { ReturningProfile };

type LatestOrderRow = {
  customer_phone: string | null;
  customer_email: string | null;
  shipping_snapshot: unknown;
  order_count: number | string;
};

type ShippingSnap = {
  firstName?: unknown;
  lastName?: unknown;
  countryCode?: unknown;
  region?: unknown;
  city?: unknown;
  address?: unknown;
  address2?: unknown;
  notes?: unknown;
};

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function splitStoredPhone(stored: string | null): { dial: string; phone: string } {
  const digits = (stored ?? "").replace(/\D/g, "");
  if (digits.startsWith("57") && digits.length >= 12) {
    return { dial: "+57", phone: digits.slice(2) };
  }
  if (digits.length >= 10) {
    return { dial: "+57", phone: digits.slice(-10) };
  }
  return { dial: "+57", phone: digits };
}

async function findLatestByDocument(
  document: string
): Promise<LatestOrderRow | null> {
  if (!hasDatabaseEnv()) return null;
  const normalized = normalizeDocument(document);
  if (normalized.length < 6) return null;

  return dbQueryOne<LatestOrderRow>(
    `SELECT o.customer_phone, o.customer_email, o.shipping_snapshot,
            COUNT(*) OVER () AS order_count
     FROM public.orders o
     WHERE o.customer_document = $1
     ORDER BY o.created_at DESC
     LIMIT 1`,
    [normalized]
  );
}

/** Existence check only. no PII beyond returning flag. */
export async function probeReturningDocument(
  document: string
): Promise<{ returning: boolean }> {
  const row = await findLatestByDocument(document);
  return { returning: Boolean(row) };
}

/**
 * Unlock profile only when document + phone match the latest order.
 * Mismatch and unknown document share the same `{ ok: false }` shape.
 */
export async function unlockReturningProfile(input: {
  document: string;
  dial: string;
  phone: string;
}): Promise<
  | { ok: true; profile: ReturningProfile }
  | { ok: false; reason: "not_found" | "mismatch" | "unavailable" }
> {
  if (!hasDatabaseEnv()) return { ok: false, reason: "unavailable" };

  const row = await findLatestByDocument(input.document);
  if (!row) return { ok: false, reason: "not_found" };

  if (!phonesMatchStored(row.customer_phone, input.dial, input.phone)) {
    return { ok: false, reason: "mismatch" };
  }

  const snap =
    row.shipping_snapshot &&
    typeof row.shipping_snapshot === "object" &&
    !Array.isArray(row.shipping_snapshot)
      ? (row.shipping_snapshot as ShippingSnap)
      : {};

  const split = splitStoredPhone(row.customer_phone);

  return {
    ok: true,
    profile: {
      firstName: asText(snap.firstName),
      lastName: asText(snap.lastName),
      email: asText(row.customer_email),
      dial: split.dial,
      phone: split.phone,
      countryCode: asText(snap.countryCode) || "CO",
      region: asText(snap.region),
      city: asText(snap.city),
      address: asText(snap.address),
      address2: asText(snap.address2),
      notes: asText(snap.notes),
      orderCount: Number(row.order_count ?? 1),
    },
  };
}
