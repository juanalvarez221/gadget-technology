import "server-only";
import { randomBytes } from "node:crypto";
import { getCatalogRepository } from "@/lib/catalog";
import { getDb } from "@/lib/db/client.server";
import { dbExecute } from "@/lib/db/pool.server";
import {
  getServerEnv,
  hasDatabaseEnv,
  manualPaymentReservationMinutes,
} from "@/lib/env.server";
import {
  OUT_OF_COVERAGE_MESSAGE,
  quoteShipping,
  type ShippingZone,
} from "@/lib/commerce/shipping";
import { normalizeCouponCode } from "@/lib/coupons/couponQuote";
import {
  quoteStoredCoupon,
  redeemCouponForOrder,
} from "@/modules/commerce/CouponService.server";

/**
 * Order creation (Phase 7).
 *
 * The server is the only source of truth for money: prices come from the
 * catalog repository and the subtotal is recomputed from them. Any amount sent
 * by the browser is ignored.
 */

export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QUANTITY = 10;

export type OrderPaymentMethod = "cod" | "wompi" | "manual";

export interface OrderLineInput {
  slug: string;
  quantity: number;
}

export interface OrderCustomerInput {
  document: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dial: string;
}

export interface OrderShippingInput {
  countryCode: string;
  region: string;
  city: string;
  address: string;
  address2?: string;
  notes?: string;
}

export interface CreateOrderInput {
  items: OrderLineInput[];
  customer: OrderCustomerInput;
  shipping: OrderShippingInput;
  paymentMethod: OrderPaymentMethod;
  couponCode?: string;
}

export interface OrderLine {
  slug: string;
  name: string;
  unitPriceCop: number;
  quantity: number;
  lineTotalCop: number;
}

export type ReservationOutcome = "reserved" | "skipped" | "unavailable";

export interface CreatedOrder {
  reference: string;
  currency: "COP";
  /** Total a cobrar: productos − descuento + envío. */
  subtotalCop: number;
  shippingCop: number;
  shippingZone: ShippingZone;
  merchandiseCop: number;
  discountCop: number;
  freeShipping: boolean;
  couponCode: string | null;
  items: OrderLine[];
  paymentMethod: OrderPaymentMethod;
  /** False when Postgres is unavailable and the order stayed in-memory. */
  persisted: boolean;
  orderId?: string;
  reservation: ReservationOutcome;
}

export type CreateOrderError =
  | "empty_cart"
  | "too_many_lines"
  | "invalid_quantity"
  | "unknown_product"
  | "persistence_failed"
  | "coupon_invalid"
  | "out_of_coverage";

export class OrderServiceError extends Error {
  constructor(
    readonly code: CreateOrderError,
    message: string
  ) {
    super(message);
    this.name = "OrderServiceError";
  }
}

/**
 * `GT-<base36 time>-<random>`. Collisions are additionally impossible because
 * `orders.reference` carries a UNIQUE constraint.
 */
export function generateOrderReference(now = Date.now()): string {
  const stamp = now.toString(36).toUpperCase();
  const noise = randomBytes(4).toString("hex").toUpperCase();
  return `GT-${stamp}-${noise}`;
}

function normalizeLines(items: OrderLineInput[]): OrderLineInput[] {
  if (!Array.isArray(items) || items.length === 0) {
    throw new OrderServiceError("empty_cart", "El carrito está vacío");
  }

  const merged = new Map<string, number>();
  for (const item of items) {
    const slug = typeof item?.slug === "string" ? item.slug.trim() : "";
    const quantity = Number(item?.quantity);
    if (!slug) {
      throw new OrderServiceError("unknown_product", "Producto inválido");
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
      throw new OrderServiceError(
        "invalid_quantity",
        `Cantidad inválida para ${slug}`
      );
    }
    merged.set(slug, Math.min((merged.get(slug) ?? 0) + quantity, MAX_LINE_QUANTITY));
  }

  if (merged.size > MAX_ORDER_LINES) {
    throw new OrderServiceError("too_many_lines", "Demasiados productos distintos");
  }

  return [...merged.entries()].map(([slug, quantity]) => ({ slug, quantity }));
}

/** Re-prices every line against the catalog. Client prices never enter here. */
export async function priceOrderLines(
  items: OrderLineInput[]
): Promise<{ lines: OrderLine[]; subtotalCop: number }> {
  const normalized = normalizeLines(items);
  const repository = getCatalogRepository();
  const catalog = await repository.listProducts();
  const bySlug = new Map(catalog.map((p) => [p.slug, p]));

  const lines: OrderLine[] = [];
  for (const item of normalized) {
    const product = bySlug.get(item.slug);
    if (!product) {
      throw new OrderServiceError(
        "unknown_product",
        `Producto no disponible: ${item.slug}`
      );
    }
    const unitPriceCop = Math.round(product.price);
    if (!Number.isInteger(unitPriceCop) || unitPriceCop < 0) {
      throw new OrderServiceError(
        "unknown_product",
        `Precio inválido para ${item.slug}`
      );
    }
    lines.push({
      slug: product.slug,
      name: product.name,
      unitPriceCop,
      quantity: item.quantity,
      lineTotalCop: unitPriceCop * item.quantity,
    });
  }

  const subtotalCop = lines.reduce((sum, line) => sum + line.lineTotalCop, 0);
  return { lines, subtotalCop };
}

async function resolveProductIds(
  slugs: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (slugs.length === 0) return map;
  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("products")
      .select("id, slug")
      .in("slug", slugs);
    if (error) throw error;
    for (const row of data ?? []) map.set(row.slug, row.id);
  } catch {
    // Seed catalog has no product rows yet; order_items.product_id stays null.
  }
  return map;
}

export async function reserveInventory(
  orderId: string,
  ttlMinutes: number = getServerEnv().inventoryReservationMinutes
): Promise<ReservationOutcome> {
  try {
    const sb = getDb();
    const { data, error } = await sb.rpc("reserve_inventory", {
      p_order_id: orderId,
      p_ttl_minutes: ttlMinutes,
    });
    if (error) throw error;
    return data === true ? "reserved" : "unavailable";
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "inventory_reservation_degraded",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return "skipped";
  }
}

/** Releases every open reservation of an order (decline, expiry, cancel). */
export async function releaseInventory(orderId: string): Promise<number> {
  try {
    const sb = getDb();
    const { data, error } = await sb.rpc("release_inventory_reservations", {
      p_order_id: orderId,
    });
    if (error) throw error;
    return typeof data === "number" ? data : 0;
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "inventory_release_degraded",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return 0;
  }
}

/** Converts open reservations into a sale: on_hand and reserved both drop. */
export async function commitInventory(orderId: string): Promise<number> {
  try {
    const sb = getDb();
    const { isEleventaInventoryMode } = await import(
      "@/modules/inventory/inventoryMode.server"
    );
    const eleventa = isEleventaInventoryMode();

    const { openSupplierNeedsForOrder } = await import(
      "@/modules/inventory/SupplierNeeds.server"
    );
    await openSupplierNeedsForOrder(orderId);

    const { data, error } = eleventa
      ? await sb.rpc("commit_inventory_reservations_hold_only", {
          p_order_id: orderId,
        })
      : await sb.rpc("commit_inventory_reservations", {
          p_order_id: orderId,
        });
    if (error) throw error;
    const n = typeof data === "number" ? data : 0;

    if (eleventa) {
      const { openWebPendingForOrder } = await import(
        "@/modules/inventory/WebPending.server"
      );
      await openWebPendingForOrder(orderId);
    }

    return n;
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "inventory_commit_degraded",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return 0;
  }
}

/**
 * Creates an order with a server-computed subtotal and immutable line
 * snapshots. Degrades to a non-persisted order when the database is absent so the
 * WhatsApp path keeps working.
 */
export async function createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  const { lines, subtotalCop: merchandiseCop } = await priceOrderLines(input.items);
  const reference = generateOrderReference();
  const couponCode = input.couponCode
    ? normalizeCouponCode(input.couponCode)
    : "";

  let discountCop = 0;
  let freeShipping = false;
  let payableCop = merchandiseCop;
  let appliedCode: string | null = null;

  if (couponCode) {
    if (!hasDatabaseEnv()) {
      throw new OrderServiceError(
        "coupon_invalid",
        "No pudimos validar el cupón. Intentá de nuevo."
      );
    }
    const quoted = await quoteStoredCoupon(couponCode, {
      merchandiseCop,
      document: input.customer.document,
    });
    if (!quoted.ok) {
      throw new OrderServiceError("coupon_invalid", quoted.message);
    }
    discountCop = quoted.quote.discountCop;
    freeShipping = quoted.quote.freeShipping;
    payableCop = quoted.quote.payableCop;
    appliedCode = quoted.coupon.code;
  }

  const shipping = quoteShipping(input.shipping, { freeShipping });
  if (!shipping) {
    throw new OrderServiceError("out_of_coverage", OUT_OF_COVERAGE_MESSAGE);
  }
  const totalCop = payableCop + shipping.feeCop;
  if (totalCop <= 0 && input.paymentMethod !== "cod") {
    throw new OrderServiceError(
      "coupon_invalid",
      "Con este cupón el total queda en cero. Elegí contraentrega o un descuento menor."
    );
  }

  const base: CreatedOrder = {
    reference,
    currency: "COP",
    subtotalCop: totalCop,
    shippingCop: shipping.feeCop,
    shippingZone: shipping.zone,
    merchandiseCop,
    discountCop,
    freeShipping,
    couponCode: appliedCode,
    items: lines,
    paymentMethod: input.paymentMethod,
    persisted: false,
    reservation: "skipped",
  };

  if (!hasDatabaseEnv()) return base;

  try {
    const sb = getDb();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .insert({
        reference,
        status: input.paymentMethod === "cod" ? "confirmed" : "pending_payment",
        currency: "COP",
        subtotal_cop: totalCop,
        shipping_cop: shipping.feeCop,
        shipping_zone: shipping.zone,
        merchandise_cop: merchandiseCop,
        discount_cop: discountCop,
        free_shipping: freeShipping,
        coupon_code: appliedCode,
        customer_email: input.customer.email,
        customer_phone: `${input.customer.dial}${input.customer.phone}`,
        customer_document: input.customer.document.replace(/\D/g, ""),
        shipping_snapshot: {
          firstName: input.customer.firstName,
          lastName: input.customer.lastName,
          countryCode: input.shipping.countryCode,
          region: input.shipping.region,
          city: input.shipping.city,
          address: input.shipping.address,
          address2: input.shipping.address2 ?? null,
          notes: input.shipping.notes ?? null,
          paymentMethod: input.paymentMethod,
          shippingZone: shipping.zone,
          shippingCop: shipping.feeCop,
        },
        ...(input.paymentMethod === "cod"
          ? {
              paid_at: new Date().toISOString(),
              confirmed_at: new Date().toISOString(),
            }
          : {}),
      })
      .select("id")
      .single();
    if (orderError) throw orderError;

    const productIds = await resolveProductIds(lines.map((line) => line.slug));
    const { error: itemsError } = await sb.from("order_items").insert(
      lines.map((line) => ({
        order_id: order.id,
        product_id: productIds.get(line.slug) ?? null,
        product_slug: line.slug,
        product_name: line.name,
        unit_price_cop: line.unitPriceCop,
        quantity: line.quantity,
      }))
    );
    if (itemsError) throw itemsError;

    if (appliedCode) {
      const redeemed = await redeemCouponForOrder({
        orderId: order.id,
        code: appliedCode,
        merchandiseCop,
        document: input.customer.document.replace(/\D/g, ""),
      });
      if (!redeemed.ok) {
        await dbExecute(`DELETE FROM public.orders WHERE id = $1`, [order.id]);
        throw new OrderServiceError("coupon_invalid", redeemed.message);
      }
    }

    const reservation = await reserveInventory(
      order.id,
      input.paymentMethod === "manual"
        ? manualPaymentReservationMinutes()
        : getServerEnv().inventoryReservationMinutes
    );
    if (input.paymentMethod === "cod") {
      await commitInventory(order.id);
    }

    const created = { ...base, persisted: true, orderId: order.id, reservation };

    if (input.paymentMethod === "cod" && order.id) {
      const { notifyOrderStatusEmail } = await import(
        "@/modules/mail/OrderMail.server"
      );
      void notifyOrderStatusEmail({ orderId: order.id, status: "confirmed" });
    }

    return created;
  } catch (error) {
    if (error instanceof OrderServiceError) throw error;
    console.error(
      JSON.stringify({
        event: "order_persistence_failed",
        reference,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    throw new OrderServiceError(
      "persistence_failed",
      "No pudimos registrar el pedido. Intentá de nuevo."
    );
  }
}

export interface OrderRecord {
  id: string;
  reference: string;
  status: string;
  subtotalCop: number;
}

export async function getOrderByReference(
  reference: string
): Promise<OrderRecord | null> {
  if (!hasDatabaseEnv()) return null;
  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("orders")
      .select("id, reference, status, subtotal_cop")
      .eq("reference", reference)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      id: data.id,
      reference: data.reference,
      status: data.status,
      subtotalCop: data.subtotal_cop,
    };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "order_lookup_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return null;
  }
}
