/**
 * Coupon quoting. Money math only: shipping is never discounted here.
 * Free shipping is a flag for ops, not a product markdown.
 */

export const COUPON_KINDS = [
  "percent_off",
  "amount_off",
  "free_shipping",
] as const;

export type CouponKind = (typeof COUPON_KINDS)[number];

export const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,23}$/;

export const COUPON_KIND_LABELS: Readonly<Record<CouponKind, string>> = {
  percent_off: "% en la compra",
  amount_off: "Pesos en la compra",
  free_shipping: "Envío gratis",
};

export type CouponStatus = "activo" | "pausado" | "vencido" | "programado";

export const COUPON_STATUS_LABELS: Readonly<Record<CouponStatus, string>> = {
  activo: "Activo",
  programado: "Programado",
  pausado: "Pausado",
  vencido: "Vencido",
};

/** Reserved so `/dashboard/coupons/nuevo` stays the create route. */
export const RESERVED_COUPON_CODES = new Set(["NUEVO"]);

export type CouponQuoteReason =
  | "invalid_code"
  | "inactive"
  | "not_started"
  | "expired"
  | "min_subtotal"
  | "exhausted"
  | "per_customer"
  | "first_order_only"
  | "unavailable";

export const COUPON_REASON_COPY: Readonly<Record<CouponQuoteReason, string>> = {
  invalid_code: "Ese cupón no es válido.",
  inactive: "Ese cupón ya no está activo.",
  not_started: "Ese cupón todavía no entra en vigencia.",
  expired: "Ese cupón ya venció.",
  min_subtotal: "El carrito no llega al mínimo de este cupón.",
  exhausted: "Ese cupón ya se usó el máximo de veces.",
  per_customer: "Ya usaste este cupón.",
  first_order_only: "Este cupón es solo para la primera compra.",
  unavailable: "No pudimos validar el cupón. Intentá de nuevo.",
};

export interface CouponRule {
  kind: CouponKind;
  percentOff: number | null;
  amountOffCop: number | null;
  maxDiscountCop: number | null;
  minSubtotalCop: number;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  maxRedemptions: number | null;
  redeemedCount: number;
}

export interface CouponRow {
  id: string;
  code: string;
  name: string;
  kind: CouponKind;
  percentOff: number | null;
  amountOffCop: number | null;
  maxDiscountCop: number | null;
  minSubtotalCop: number;
  startsAt: string | null;
  endsAt: string | null;
  maxRedemptions: number | null;
  maxPerCustomer: number | null;
  firstOrderOnly: boolean;
  redeemedCount: number;
  active: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemptionRow {
  id: string;
  orderId: string;
  orderReference: string;
  orderStatus: string;
  documentMask: string;
  discountCop: number;
  freeShipping: boolean;
  createdAt: string;
}

export interface CouponQuote {
  discountCop: number;
  freeShipping: boolean;
  merchandiseCop: number;
  payableCop: number;
}

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function isCouponKind(value: unknown): value is CouponKind {
  return (
    typeof value === "string" &&
    (COUPON_KINDS as readonly string[]).includes(value)
  );
}

export function quoteCoupon(
  rule: CouponRule,
  merchandiseCop: number,
  now = new Date()
): { ok: true; quote: CouponQuote } | { ok: false; reason: CouponQuoteReason } {
  if (!Number.isInteger(merchandiseCop) || merchandiseCop < 0) {
    return { ok: false, reason: "unavailable" };
  }
  if (!rule.active) return { ok: false, reason: "inactive" };

  if (rule.startsAt) {
    const start = Date.parse(rule.startsAt);
    if (Number.isFinite(start) && now.getTime() < start) {
      return { ok: false, reason: "not_started" };
    }
  }
  if (rule.endsAt) {
    const end = Date.parse(rule.endsAt);
    if (Number.isFinite(end) && now.getTime() > end) {
      return { ok: false, reason: "expired" };
    }
  }

  if (
    rule.maxRedemptions != null &&
    rule.redeemedCount >= rule.maxRedemptions
  ) {
    return { ok: false, reason: "exhausted" };
  }

  if (merchandiseCop < rule.minSubtotalCop) {
    return { ok: false, reason: "min_subtotal" };
  }

  let discountCop = 0;
  let freeShipping = false;

  if (rule.kind === "percent_off") {
    const percent = rule.percentOff ?? 0;
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
      return { ok: false, reason: "unavailable" };
    }
    discountCop = Math.floor((merchandiseCop * percent) / 100);
    if (rule.maxDiscountCop != null) {
      discountCop = Math.min(discountCop, rule.maxDiscountCop);
    }
  } else if (rule.kind === "amount_off") {
    const amount = rule.amountOffCop ?? 0;
    if (!Number.isInteger(amount) || amount < 1) {
      return { ok: false, reason: "unavailable" };
    }
    discountCop = amount;
  } else if (rule.kind === "free_shipping") {
    freeShipping = true;
    discountCop = 0;
  } else {
    return { ok: false, reason: "unavailable" };
  }

  if (discountCop > merchandiseCop) discountCop = merchandiseCop;
  if (discountCop < 0) discountCop = 0;

  return {
    ok: true,
    quote: {
      discountCop,
      freeShipping,
      merchandiseCop,
      payableCop: merchandiseCop - discountCop,
    },
  };
}

export function describeCouponRule(rule: {
  kind: CouponKind;
  percentOff: number | null;
  amountOffCop: number | null;
  maxDiscountCop: number | null;
}): string {
  if (rule.kind === "percent_off") {
    const base = `${rule.percentOff ?? 0}% en productos`;
    if (rule.maxDiscountCop) {
      return `${base}, tope ${rule.maxDiscountCop.toLocaleString("es-CO")} COP`;
    }
    return base;
  }
  if (rule.kind === "amount_off") {
    return `${(rule.amountOffCop ?? 0).toLocaleString("es-CO")} COP en productos`;
  }
  return "Envío gratis. No descuenta productos.";
}

export function couponStatus(
  row: Pick<CouponRow, "active" | "startsAt" | "endsAt">,
  now = Date.now()
): CouponStatus {
  if (!row.active) return "pausado";
  if (row.endsAt && Date.parse(row.endsAt) < now) return "vencido";
  if (row.startsAt && Date.parse(row.startsAt) > now) return "programado";
  return "activo";
}

export function couponWindowLabel(row: Pick<CouponRow, "startsAt" | "endsAt">): string {
  if (!row.startsAt && !row.endsAt) return "Sin vencimiento";
  const fmt = (value: string) =>
    new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(value));
  if (row.startsAt && row.endsAt) {
    return `${fmt(row.startsAt)} a ${fmt(row.endsAt)}`;
  }
  if (row.startsAt) return `Desde ${fmt(row.startsAt)}`;
  return `Hasta ${fmt(row.endsAt!)}`;
}

export function couponHref(code: string): string {
  return `/dashboard/coupons/${encodeURIComponent(code)}`;
}
