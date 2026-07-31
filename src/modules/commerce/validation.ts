import type {
  CreateOrderInput,
  OrderPaymentMethod,
} from "@/modules/commerce/OrderService.server";

/**
 * Typed guards for the checkout payload.
 *
 * Nothing money-related is read here on purpose: any `price`, `subtotal` or
 * `amount` sent by the browser is dropped before it reaches the service.
 */

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const MAX_TEXT = 200;
const MAX_NOTES = 500;

function text(value: unknown, max = MAX_TEXT): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 12;
}

function parsePaymentMethod(value: unknown): OrderPaymentMethod | null {
  if (value === "cod" || value === "wompi") return value;
  return null;
}

export function parseCreateOrderBody(
  raw: unknown
): ValidationResult<CreateOrderInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Cuerpo inválido" };
  }
  const body = raw as Record<string, unknown>;

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, error: "El carrito está vacío" };
  }

  const items: CreateOrderInput["items"] = [];
  for (const entry of body.items) {
    if (!entry || typeof entry !== "object") {
      return { ok: false, error: "Ítem inválido" };
    }
    const item = entry as Record<string, unknown>;
    const slug = text(item.slug, 120);
    const quantity = Number(item.quantity);
    if (!/^[a-z0-9-]{2,120}$/.test(slug)) {
      return { ok: false, error: "Producto inválido" };
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return { ok: false, error: "Cantidad inválida" };
    }
    items.push({ slug, quantity });
  }

  const customerRaw = (body.customer ?? {}) as Record<string, unknown>;
  const customer = {
    firstName: text(customerRaw.firstName),
    lastName: text(customerRaw.lastName),
    email: text(customerRaw.email),
    phone: text(customerRaw.phone, 32),
    dial: text(customerRaw.dial, 8) || "+57",
  };
  if (customer.firstName.length < 2 || customer.lastName.length < 2) {
    return { ok: false, error: "Nombre incompleto" };
  }
  if (!isEmail(customer.email)) return { ok: false, error: "Correo inválido" };
  if (!isPhone(customer.phone)) return { ok: false, error: "Celular inválido" };

  const shippingRaw = (body.shipping ?? {}) as Record<string, unknown>;
  const shipping = {
    countryCode: text(shippingRaw.countryCode, 4),
    region: text(shippingRaw.region),
    city: text(shippingRaw.city),
    address: text(shippingRaw.address),
    address2: text(shippingRaw.address2) || undefined,
    notes: text(shippingRaw.notes, MAX_NOTES) || undefined,
  };
  if (!shipping.countryCode) return { ok: false, error: "País requerido" };
  if (!shipping.region || !shipping.city) {
    return { ok: false, error: "Región y ciudad requeridas" };
  }
  if (shipping.address.length < 5) {
    return { ok: false, error: "Dirección incompleta" };
  }

  const paymentMethod = parsePaymentMethod(body.paymentMethod);
  if (!paymentMethod) return { ok: false, error: "Medio de pago inválido" };

  return { ok: true, value: { items, customer, shipping, paymentMethod } };
}
