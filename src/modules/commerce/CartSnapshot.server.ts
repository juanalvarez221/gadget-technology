import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import { getRuntimeProductBySlug } from "@/lib/catalog/runtime";

export const CART_SESSION_COOKIE = "gt_cart_sid";

const MAX_LINES = 20;
const MAX_QTY = 10;

const cartLineSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  qty: z.number().int().min(1).max(MAX_QTY),
});

export const cartSnapshotUpsertSchema = z.object({
  lines: z.array(cartLineSchema).max(MAX_LINES),
  checkoutStep: z
    .enum(["cart", "contact", "delivery", "payment"])
    .optional()
    .nullable(),
  source: z.enum(["sync", "checkout", "beacon", "contact"]).default("sync"),
  visitorKey: z.string().trim().min(8).max(128).optional().nullable(),
  sessionKey: z.string().trim().min(8).max(128).optional().nullable(),
  /** Contact only when the shopper already typed it in checkout. */
  email: z.string().trim().email().max(200).optional().nullable(),
  phone: z.string().trim().min(7).max(32).optional().nullable(),
  customerName: z.string().trim().min(1).max(120).optional().nullable(),
  /** Mark this snapshot converted after a successful order. */
  convertedOrderId: z.string().uuid().optional().nullable(),
  markConverted: z.boolean().optional(),
});

export type CartSnapshotUpsertInput = z.infer<typeof cartSnapshotUpsertSchema>;

export interface AbandonedCartSummary {
  id: string;
  status: string;
  lineCount: number;
  itemCount: number;
  estimatedSubtotalCop: number | null;
  email: string | null;
  phone: string | null;
  customerName: string | null;
  checkoutStep: string | null;
  lines: Array<{ slug: string; qty: number }>;
  lastActivityAt: string;
  abandonedAt: string | null;
  createdAt: string;
}

export function isCartSnapshotsEnabled(): boolean {
  const flag = getServerEnv().cartSnapshots;
  if (flag === "off") return false;
  return hasDatabaseEnv();
}

export function getCartRetentionDays(): number {
  return getServerEnv().cartRetentionDays;
}

export function getCartAbandonedAfterHours(): number {
  return getServerEnv().cartAbandonedAfterHours;
}

export function createCartSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashCartSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readCartSessionToken(request: Request): string | undefined {
  const cookie = request.headers.get("cookie");
  if (!cookie) return undefined;
  const match = cookie.match(
    new RegExp(`(?:^|;\\s*)${CART_SESSION_COOKIE}=([^;]+)`)
  );
  const raw = match?.[1]?.trim();
  if (!raw) return undefined;
  return /^[A-Za-z0-9_-]{16,128}$/.test(raw) ? raw : undefined;
}

export function cartSessionCookieOptions() {
  const maxAge = Math.min(
    getCartRetentionDays() * 24 * 60 * 60,
    60 * 60 * 24 * 30
  );
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(60 * 60, maxAge),
  };
}

function normalizeLines(
  lines: Array<{ slug: string; qty: number }>
): Array<{ slug: string; qty: number }> {
  const map = new Map<string, number>();
  for (const line of lines) {
    const slug = line.slug.trim();
    if (!slug) continue;
    // Drop unknown catalog slugs. never persist junk.
    if (!getRuntimeProductBySlug(slug)) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.floor(line.qty)));
    map.set(slug, Math.min(MAX_QTY, (map.get(slug) ?? 0) + qty));
    if (map.size >= MAX_LINES) break;
  }
  return [...map.entries()].map(([slug, qty]) => ({ slug, qty }));
}

function estimateSubtotalCop(
  lines: Array<{ slug: string; qty: number }>
): number | null {
  let total = 0;
  let any = false;
  for (const line of lines) {
    const product = getRuntimeProductBySlug(line.slug);
    if (!product) continue;
    any = true;
    total += product.price * line.qty;
  }
  return any ? total : null;
}

function logFailure(operation: string, error: unknown) {
  console.warn(
    JSON.stringify({
      event: "cart_snapshot_degraded",
      operation,
      message: error instanceof Error ? error.message : "unknown",
    })
  );
}

export interface UpsertCartSnapshotResult {
  id: string | null;
  issuedToken?: string;
  saved: boolean;
}

/**
 * Upserts a cart snapshot. Empty carts are not stored (and clear active rows).
 * Contact fields are only written when the payload includes them (checkout path).
 */
export async function upsertCartSnapshot(
  token: string | undefined,
  input: CartSnapshotUpsertInput
): Promise<UpsertCartSnapshotResult> {
  if (!isCartSnapshotsEnabled()) return { id: null, saved: false };

  const lines = normalizeLines(input.lines);
  const lineCount = lines.length;
  const itemCount = lines.reduce((sum, l) => sum + l.qty, 0);
  const estimatedSubtotalCop = estimateSubtotalCop(lines);

  try {
    const sb = getDb();
    let opaqueHash: string;
    let issuedToken: string | undefined;

    if (token) {
      opaqueHash = hashCartSessionToken(token);
    } else {
      issuedToken = createCartSessionToken();
      opaqueHash = hashCartSessionToken(issuedToken);
    }

    // Empty cart: mark active snapshot expired / wipe lines (no empty clutter).
    if (lineCount === 0) {
      if (!token) return { id: null, saved: false, issuedToken };
      const converted = Boolean(input.convertedOrderId || input.markConverted);
      const { data } = await sb
        .from("cart_snapshots")
        .update({
          lines: [],
          line_count: 0,
          item_count: 0,
          estimated_subtotal_cop: null,
          status: converted ? "converted" : "expired",
          converted_order_id: input.convertedOrderId ?? null,
          converted_at: converted ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
          last_activity_at: new Date().toISOString(),
        })
        .eq("opaque_token", opaqueHash)
        .in("status", ["active", "abandoned"])
        .select("id")
        .maybeSingle();
      return { id: data?.id ?? null, saved: Boolean(data), issuedToken };
    }

    const now = new Date().toISOString();

    const { data: existing } = await sb
      .from("cart_snapshots")
      .select("id, email, phone, customer_name, status")
      .eq("opaque_token", opaqueHash)
      .maybeSingle();

    if (
      existing?.status === "converted" &&
      !input.convertedOrderId &&
      !input.markConverted
    ) {
      // Don't resurrect a converted cart from a stale beacon.
      return { id: existing.id, saved: false, issuedToken };
    }

    const converted = Boolean(input.convertedOrderId || input.markConverted);

    const patch: Record<string, unknown> = {
      opaque_token: opaqueHash,
      lines,
      line_count: lineCount,
      item_count: itemCount,
      estimated_subtotal_cop: estimatedSubtotalCop,
      checkout_step: input.checkoutStep ?? "cart",
      source: input.source,
      visitor_key: input.visitorKey ?? null,
      session_key: input.sessionKey ?? null,
      status: converted ? "converted" : "active",
      abandoned_at: null,
      updated_at: now,
      last_activity_at: now,
    };

    if (converted) {
      patch.converted_order_id = input.convertedOrderId ?? null;
      patch.converted_at = now;
    }

    // Preserve prior contact unless this payload explicitly refreshes it.
    if (input.email) patch.email = input.email.toLowerCase();
    else if (existing?.email) patch.email = existing.email;
    if (input.phone) patch.phone = input.phone;
    else if (existing?.phone) patch.phone = existing.phone;
    if (input.customerName) patch.customer_name = input.customerName;
    else if (existing?.customer_name) patch.customer_name = existing.customer_name;

    if (existing?.id) {
      const { data, error } = await sb
        .from("cart_snapshots")
        .update(patch)
        .eq("id", existing.id)
        .select("id")
        .single();
      if (error) throw error;
      return { id: data.id, saved: true, issuedToken };
    }

    const { data, error } = await sb
      .from("cart_snapshots")
      .insert(patch)
      .select("id")
      .single();

    if (error) throw error;
    return { id: data.id, saved: true, issuedToken };
  } catch (error) {
    logFailure("upsertCartSnapshot", error);
    return { id: null, saved: false };
  }
}

/** Ops list: abandoned + stale active carts with value. */
export async function listAbandonedCartSnapshots(
  limit = 25
): Promise<AbandonedCartSummary[] | null> {
  if (!isCartSnapshotsEnabled()) return null;

  try {
    const sb = getDb();
    const idleHours = getCartAbandonedAfterHours();

    // Promote stale actives first (best-effort).
    await sb.rpc("mark_stale_cart_snapshots", {
      p_idle_hours: idleHours,
    });

    const { data, error } = await sb
      .from("cart_snapshots")
      .select(
        "id, status, line_count, item_count, estimated_subtotal_cop, email, phone, customer_name, checkout_step, lines, last_activity_at, abandoned_at, created_at"
      )
      .eq("status", "abandoned")
      .order("last_activity_at", { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 50));

    if (error) throw error;

    const rows = (data ?? []).filter(
      (row: { line_count: number }) => Number(row.line_count) > 0
    );

    return rows.map(
      (row: {
        id: string;
        status: string;
        line_count: number;
        item_count: number;
        estimated_subtotal_cop: number | null;
        email: string | null;
        phone: string | null;
        customer_name: string | null;
        checkout_step: string | null;
        lines: unknown;
        last_activity_at: string;
        abandoned_at: string | null;
        created_at: string;
      }) => {
        const rawLines = Array.isArray(row.lines) ? row.lines : [];
        const lines = rawLines
          .map((l) => {
            if (!l || typeof l !== "object") return null;
            const o = l as { slug?: unknown; qty?: unknown };
            if (typeof o.slug !== "string") return null;
            const qty = Number(o.qty);
            if (!Number.isFinite(qty) || qty < 1) return null;
            return { slug: o.slug, qty: Math.floor(qty) };
          })
          .filter(Boolean) as Array<{ slug: string; qty: number }>;

        return {
          id: row.id,
          status: row.status,
          lineCount: row.line_count,
          itemCount: row.item_count,
          estimatedSubtotalCop: row.estimated_subtotal_cop,
          email: row.email,
          phone: row.phone,
          customerName: row.customer_name,
          checkoutStep: row.checkout_step,
          lines,
          lastActivityAt: row.last_activity_at,
          abandonedAt: row.abandoned_at,
          createdAt: row.created_at,
        } satisfies AbandonedCartSummary;
      }
    );
  } catch (error) {
    logFailure("listAbandonedCartSnapshots", error);
    return null;
  }
}

export async function getAbandonedCartStats(): Promise<{
  abandoned: number;
  withContact: number;
  estimatedValueCop: number;
} | null> {
  if (!isCartSnapshotsEnabled()) return null;
  try {
    const rows = await listAbandonedCartSnapshots(50);
    if (!rows) return null;
    return {
      abandoned: rows.length,
      withContact: rows.filter((r) => r.email || r.phone).length,
      estimatedValueCop: rows.reduce(
        (sum, r) => sum + (r.estimatedSubtotalCop ?? 0),
        0
      ),
    };
  } catch (error) {
    logFailure("getAbandonedCartStats", error);
    return null;
  }
}
