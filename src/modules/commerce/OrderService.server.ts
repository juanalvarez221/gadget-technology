import "server-only";
import { randomBytes } from "node:crypto";
import { getCatalogRepository } from "@/lib/catalog";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";

/**
 * Order creation (Phase 7).
 *
 * The server is the only source of truth for money: prices come from the
 * catalog repository and the subtotal is recomputed from them. Any amount sent
 * by the browser is ignored.
 */

export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QUANTITY = 10;

export type OrderPaymentMethod = "cod" | "wompi";

export interface OrderLineInput {
  slug: string;
  quantity: number;
}

export interface OrderCustomerInput {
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
  subtotalCop: number;
  items: OrderLine[];
  paymentMethod: OrderPaymentMethod;
  /** False when Supabase is unavailable and the order stayed in-memory. */
  persisted: boolean;
  orderId?: string;
  reservation: ReservationOutcome;
}

export type CreateOrderError =
  | "empty_cart"
  | "too_many_lines"
  | "invalid_quantity"
  | "unknown_product"
  | "insufficient_stock"
  | "persistence_failed";

export class OrderServiceError extends Error {
  constructor(
    readonly code: CreateOrderError,
    message: string
  ) {
    super(message);
    this.name = "OrderServiceError";
  }
}

/** Inventory is only enforced once `inventory_levels` is seeded (RISK-07). */
function inventoryEnforcementEnabled(): boolean {
  return process.env.INVENTORY_ENFORCEMENT?.trim().toLowerCase() === "on";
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

async function reserveInventory(orderId: string): Promise<ReservationOutcome> {
  try {
    const sb = getDb();
    const { data, error } = await sb.rpc("reserve_inventory", {
      p_order_id: orderId,
      p_ttl_minutes: getServerEnv().inventoryReservationMinutes,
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
    const { data, error } = await sb.rpc("commit_inventory_reservations", {
      p_order_id: orderId,
    });
    if (error) throw error;
    return typeof data === "number" ? data : 0;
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
 * snapshots. Degrades to a non-persisted order when Supabase is absent so the
 * WhatsApp path keeps working.
 */
export async function createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  const { lines, subtotalCop } = await priceOrderLines(input.items);
  const reference = generateOrderReference();

  const base: CreatedOrder = {
    reference,
    currency: "COP",
    subtotalCop,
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
        subtotal_cop: subtotalCop,
        customer_email: input.customer.email,
        customer_phone: `${input.customer.dial}${input.customer.phone}`,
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

    const reservation = await reserveInventory(order.id);
    if (reservation === "unavailable" && inventoryEnforcementEnabled()) {
      await releaseInventory(order.id);
      await sb.from("orders").update({ status: "cancelled" }).eq("id", order.id);
      throw new OrderServiceError(
        "insufficient_stock",
        "Sin stock suficiente para uno de los productos"
      );
    }

    if (input.paymentMethod === "cod" && reservation !== "unavailable") {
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
