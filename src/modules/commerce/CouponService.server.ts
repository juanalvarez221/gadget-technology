import "server-only";
import { dbQuery, dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  COUPON_REASON_COPY,
  normalizeCouponCode,
  quoteCoupon,
  type CouponKind,
  type CouponQuote,
  type CouponQuoteReason,
  type CouponRedemptionRow,
  type CouponRow,
  type CouponRule,
} from "@/lib/coupons/couponQuote";

export type { CouponRow, CouponRedemptionRow };

export interface CouponQuoteContext {
  merchandiseCop: number;
  document?: string | null;
  now?: Date;
}

export type CouponQuoteResult =
  | { ok: true; coupon: CouponRow; quote: CouponQuote }
  | { ok: false; reason: CouponQuoteReason; message: string };

const COUPON_SELECT = `id, code, name, kind, percent_off, amount_off_cop, max_discount_cop,
            min_subtotal_cop, starts_at, ends_at, max_redemptions, max_per_customer,
            first_order_only, redeemed_count, active, notes, created_at, updated_at`;

type CouponDbRow = {
  id: string;
  code: string;
  name: string;
  kind: CouponKind;
  percent_off: number | null;
  amount_off_cop: number | null;
  max_discount_cop: number | null;
  min_subtotal_cop: number;
  starts_at: string | null;
  ends_at: string | null;
  max_redemptions: number | null;
  max_per_customer: number | null;
  first_order_only: boolean;
  redeemed_count: number;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

function mapCoupon(row: CouponDbRow): CouponRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    kind: row.kind,
    percentOff: row.percent_off,
    amountOffCop: row.amount_off_cop,
    maxDiscountCop: row.max_discount_cop,
    minSubtotalCop: row.min_subtotal_cop,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    maxRedemptions: row.max_redemptions,
    maxPerCustomer: row.max_per_customer,
    firstOrderOnly: row.first_order_only,
    redeemedCount: row.redeemed_count,
    active: row.active,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRule(row: CouponRow): CouponRule {
  return {
    kind: row.kind,
    percentOff: row.percentOff,
    amountOffCop: row.amountOffCop,
    maxDiscountCop: row.maxDiscountCop,
    minSubtotalCop: row.minSubtotalCop,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    active: row.active,
    maxRedemptions: row.maxRedemptions,
    redeemedCount: row.redeemedCount,
  };
}

async function countPriorOrders(
  document: string,
  excludeOrderId?: string
): Promise<number> {
  const row = await dbQueryOne<{ n: number }>(
    `SELECT count(*)::int AS n
     FROM public.orders
     WHERE regexp_replace(coalesce(customer_document, ''), '\\D', '', 'g') = $1
       AND status::text NOT IN ('cancelled', 'draft')
       AND ($2::uuid IS NULL OR id <> $2)`,
    [document, excludeOrderId ?? null]
  );
  return row?.n ?? 0;
}

async function countCustomerRedemptions(
  couponId: string,
  document: string
): Promise<number> {
  const row = await dbQueryOne<{ n: number }>(
    `SELECT count(*)::int AS n
     FROM public.coupon_redemptions
     WHERE coupon_id = $1
       AND regexp_replace(coalesce(customer_document, ''), '\\D', '', 'g') = $2`,
    [couponId, document]
  );
  return row?.n ?? 0;
}

async function eligibilityExtras(
  coupon: CouponRow,
  document: string | null | undefined,
  excludeOrderId?: string
): Promise<CouponQuoteReason | null> {
  const digits = document?.replace(/\D/g, "") ?? "";
  if (coupon.firstOrderOnly) {
    if (digits.length < 6) return "first_order_only";
    const prior = await countPriorOrders(digits, excludeOrderId);
    if (prior > 0) return "first_order_only";
  }
  if (coupon.maxPerCustomer != null) {
    if (digits.length < 6) return "per_customer";
    const used = await countCustomerRedemptions(coupon.id, digits);
    if (used >= coupon.maxPerCustomer) return "per_customer";
  }
  return null;
}

export async function listCoupons(): Promise<CouponRow[]> {
  if (!hasDatabaseEnv()) return [];
  try {
    const rows = await dbQuery<CouponDbRow>(
      `SELECT ${COUPON_SELECT}
       FROM public.coupons
       ORDER BY created_at DESC`
    );
    return rows.map(mapCoupon);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "coupon_list_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return [];
  }
}

export async function getCouponByCode(raw: string): Promise<CouponRow | null> {
  const code = normalizeCouponCode(raw);
  if (!code || !hasDatabaseEnv()) return null;
  try {
    const row = await dbQueryOne<CouponDbRow>(
      `SELECT ${COUPON_SELECT}
       FROM public.coupons
       WHERE code = $1`,
      [code]
    );
    return row ? mapCoupon(row) : null;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "coupon_get_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return null;
  }
}

export interface CouponsHub {
  rows: CouponRow[];
  totalDiscountCop: number;
  totalRedemptions: number;
  freeShippingRedemptions: number;
}

function maskDocument(value: string | null): string {
  if (!value) return "·";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return "·";
  return `***${digits.slice(-4)}`;
}

export async function getCouponsHub(): Promise<CouponsHub> {
  const empty: CouponsHub = {
    rows: [],
    totalDiscountCop: 0,
    totalRedemptions: 0,
    freeShippingRedemptions: 0,
  };
  if (!hasDatabaseEnv()) return empty;
  const rows = await listCoupons();
  try {
    const stats = await dbQueryOne<{
      discount_cop: string | number;
      redemptions: string | number;
      free_shipping: string | number;
    }>(
      `SELECT COALESCE(SUM(discount_cop), 0) AS discount_cop,
              COUNT(*)::int AS redemptions,
              COUNT(*) FILTER (WHERE free_shipping)::int AS free_shipping
       FROM public.coupon_redemptions`
    );
    return {
      rows,
      totalDiscountCop: Number(stats?.discount_cop ?? 0) || 0,
      totalRedemptions: Number(stats?.redemptions ?? 0) || 0,
      freeShippingRedemptions: Number(stats?.free_shipping ?? 0) || 0,
    };
  } catch {
    return { ...empty, rows };
  }
}

export async function listCouponRedemptions(
  couponId: string
): Promise<CouponRedemptionRow[]> {
  if (!hasDatabaseEnv()) return [];
  try {
    const rows = await dbQuery<{
      id: string;
      order_id: string;
      customer_document: string | null;
      discount_cop: number;
      free_shipping: boolean;
      created_at: string;
      reference: string;
      order_status: string;
    }>(
      `SELECT r.id, r.order_id, r.customer_document, r.discount_cop, r.free_shipping,
              r.created_at, o.reference, o.status::text AS order_status
       FROM public.coupon_redemptions r
       INNER JOIN public.orders o ON o.id = r.order_id
       WHERE r.coupon_id = $1
       ORDER BY r.created_at DESC
       LIMIT 80`,
      [couponId]
    );
    return rows.map((row) => ({
      id: row.id,
      orderId: row.order_id,
      orderReference: row.reference,
      orderStatus: row.order_status,
      documentMask: maskDocument(row.customer_document),
      discountCop: row.discount_cop,
      freeShipping: row.free_shipping,
      createdAt: row.created_at,
    }));
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "coupon_redemptions_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return [];
  }
}

export async function quoteStoredCoupon(
  rawCode: string,
  context: CouponQuoteContext
): Promise<CouponQuoteResult> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return {
      ok: false,
      reason: "invalid_code",
      message: COUPON_REASON_COPY.invalid_code,
    };
  }
  if (!hasDatabaseEnv()) {
    return {
      ok: false,
      reason: "unavailable",
      message: COUPON_REASON_COPY.unavailable,
    };
  }

  try {
    const row = await dbQueryOne<CouponDbRow>(
      `SELECT ${COUPON_SELECT}
       FROM public.coupons
       WHERE code = $1`,
      [code]
    );
    if (!row) {
      return {
        ok: false,
        reason: "invalid_code",
        message: COUPON_REASON_COPY.invalid_code,
      };
    }
    const coupon = mapCoupon(row);
    const quoted = quoteCoupon(
      toRule(coupon),
      context.merchandiseCop,
      context.now ?? new Date()
    );
    if (!quoted.ok) {
      let message = COUPON_REASON_COPY[quoted.reason];
      if (quoted.reason === "min_subtotal" && coupon.minSubtotalCop > 0) {
        message = `Este cupón pide un mínimo de ${coupon.minSubtotalCop.toLocaleString("es-CO")} COP en productos.`;
      }
      return { ok: false, reason: quoted.reason, message };
    }
    const extra = await eligibilityExtras(coupon, context.document);
    if (extra) {
      return { ok: false, reason: extra, message: COUPON_REASON_COPY[extra] };
    }
    return { ok: true, coupon, quote: quoted.quote };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "coupon_quote_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return {
      ok: false,
      reason: "unavailable",
      message: COUPON_REASON_COPY.unavailable,
    };
  }
}

export interface RedeemedCoupon {
  couponId: string;
  code: string;
  quote: CouponQuote;
}

/**
 * Locks the coupon, re-validates, writes the redemption and stamps the order.
 * Call after the order row exists, inside the same request.
 */
export async function redeemCouponForOrder(options: {
  orderId: string;
  code: string;
  merchandiseCop: number;
  document: string | null;
}): Promise<CouponQuoteResult & { redeemed?: RedeemedCoupon }> {
  const preview = await quoteStoredCoupon(options.code, {
    merchandiseCop: options.merchandiseCop,
    document: options.document,
  });
  if (!preview.ok) return preview;

  try {
    await withTransaction(async (query) => {
      const locked = await query<CouponDbRow>(
        `SELECT id, code, name, kind, percent_off, amount_off_cop, max_discount_cop,
                min_subtotal_cop, starts_at, ends_at, max_redemptions, max_per_customer,
                first_order_only, redeemed_count, active, notes, created_at, updated_at
         FROM public.coupons
         WHERE id = $1
         FOR UPDATE`,
        [preview.coupon.id]
      );
      const row = locked[0];
      if (!row) throw new Error("coupon_missing");
      const coupon = mapCoupon(row);
      const quoted = quoteCoupon(
        toRule(coupon),
        options.merchandiseCop,
        new Date()
      );
      if (!quoted.ok) throw new Error(quoted.reason);

      if (coupon.firstOrderOnly || coupon.maxPerCustomer != null) {
        const extra = await eligibilityExtras(
          coupon,
          options.document,
          options.orderId
        );
        if (extra) throw new Error(extra);
      }

      const payable = quoted.quote.payableCop;
      await query(
        `UPDATE public.orders
         SET merchandise_cop = $2,
             discount_cop = $3,
             subtotal_cop = $4,
             free_shipping = $5,
             coupon_id = $6,
             coupon_code = $7
         WHERE id = $1`,
        [
          options.orderId,
          quoted.quote.merchandiseCop,
          quoted.quote.discountCop,
          payable,
          quoted.quote.freeShipping,
          coupon.id,
          coupon.code,
        ]
      );
      await query(
        `INSERT INTO public.coupon_redemptions
           (coupon_id, order_id, code, customer_document, discount_cop, free_shipping)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          coupon.id,
          options.orderId,
          coupon.code,
          options.document,
          quoted.quote.discountCop,
          quoted.quote.freeShipping,
        ]
      );
      await query(
        `UPDATE public.coupons
         SET redeemed_count = redeemed_count + 1, updated_at = now()
         WHERE id = $1`,
        [coupon.id]
      );
    });

    return {
      ok: true,
      coupon: preview.coupon,
      quote: preview.quote,
      redeemed: {
        couponId: preview.coupon.id,
        code: preview.coupon.code,
        quote: preview.quote,
      },
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    const known: CouponQuoteReason[] = [
      "invalid_code",
      "inactive",
      "not_started",
      "expired",
      "min_subtotal",
      "exhausted",
      "per_customer",
      "first_order_only",
    ];
    if (known.includes(reason as CouponQuoteReason)) {
      const typed = reason as CouponQuoteReason;
      return { ok: false, reason: typed, message: COUPON_REASON_COPY[typed] };
    }
    console.error(
      JSON.stringify({
        event: "coupon_redeem_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return {
      ok: false,
      reason: "unavailable",
      message: COUPON_REASON_COPY.unavailable,
    };
  }
}
