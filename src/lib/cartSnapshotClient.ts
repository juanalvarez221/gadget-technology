/**
 * Strategic cart snapshot client.
 * Persists recoverable carts without trusting client prices.
 * PII only after checkout contact is filled.
 */

import { getAnalyticsIdentity } from "@/lib/analytics/client";

export interface CartSnapshotLine {
  slug: string;
  qty: number;
}

export interface SyncCartSnapshotInput {
  lines: CartSnapshotLine[];
  checkoutStep?: "cart" | "contact" | "delivery" | "payment";
  source?: "sync" | "checkout" | "beacon" | "contact";
  email?: string;
  phone?: string;
  customerName?: string;
  convertedOrderId?: string;
  markConverted?: boolean;
}

function payloadFrom(input: SyncCartSnapshotInput) {
  const identity = getAnalyticsIdentity();
  return {
    lines: input.lines.map((l) => ({
      slug: l.slug,
      qty: l.qty,
    })),
    checkoutStep: input.checkoutStep ?? "cart",
    source: input.source ?? "sync",
    visitorKey: identity.visitor_key,
    sessionKey: identity.session_key,
    email: input.email || undefined,
    phone: input.phone || undefined,
    customerName: input.customerName || undefined,
    convertedOrderId: input.convertedOrderId || undefined,
    markConverted: input.markConverted || undefined,
  };
}

/** Normal sync (fetch). Use for checkout steps and debounced cart edits. */
export async function syncCartSnapshot(
  input: SyncCartSnapshotInput
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/cart/snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      keepalive: true,
      body: JSON.stringify(payloadFrom(input)),
    });
  } catch {
    // Soft-fail: local cart remains source of truth for UX.
  }
}

/** Tab close / hide. prefer sendBeacon so the request survives unload. */
export function beaconCartSnapshot(input: SyncCartSnapshotInput): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(payloadFrom({ ...input, source: "beacon" }));
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/cart/snapshot", blob);
      return;
    }
  } catch {
    // fall through
  }
  void syncCartSnapshot({ ...input, source: "beacon" });
}
