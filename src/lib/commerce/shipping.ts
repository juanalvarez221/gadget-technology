/**
 * Envío y medios de pago por zona. Módulo puro (cliente + servidor).
 *
 * - Valle de Aburrá: flete local, contraentrega o transferencia.
 * - Resto de Colombia: flete nacional, solo transferencia con comprobante.
 * - Fuera de Colombia: no despachamos desde la web.
 *
 * El servidor recalcula todo esto: lo que muestre el navegador es solo una vista.
 */

import {
  COD_VALLE_ABURRA_CITY_LABELS,
  isCodEligibleLocation,
} from "@/lib/commerce/codCoverage";

export const SHIPPING_COUNTRY = "CO";

export type ShippingZone = "valle_aburra" | "national";

export const SHIPPING_FEES_COP: Record<ShippingZone, number> = {
  valle_aburra: 15_000,
  national: 20_000,
};

export const SHIPPING_ZONE_LABEL: Record<ShippingZone, string> = {
  valle_aburra: "Valle de Aburrá",
  national: "Resto de Colombia",
};

export const SHIPPING_ETA: Record<ShippingZone, string> = {
  valle_aburra: "1 a 3 días hábiles",
  national: "3 a 8 días hábiles",
};

/** Días hábiles [min, max] para datos estructurados (schema.org). */
export const SHIPPING_TRANSIT_DAYS: Record<ShippingZone, [number, number]> = {
  valle_aburra: [1, 3],
  national: [3, 8],
};

export interface ShippingLocation {
  countryCode?: string | null;
  region: string;
  city: string;
}

export function isShippableCountry(countryCode?: string | null): boolean {
  return (countryCode ?? SHIPPING_COUNTRY).trim().toUpperCase() === SHIPPING_COUNTRY;
}

/** null = destino fuera de cobertura (otro país). */
export function resolveShippingZone(location: ShippingLocation): ShippingZone | null {
  if (!isShippableCountry(location.countryCode)) return null;
  return isCodEligibleLocation(location) ? "valle_aburra" : "national";
}

export interface ShippingQuote {
  zone: ShippingZone;
  /** Lo que se cobra (0 si un cupón regala el envío). */
  feeCop: number;
  /** Tarifa de lista de la zona, antes de cupones. */
  listFeeCop: number;
  waivedByCoupon: boolean;
  label: string;
  eta: string;
}

export function quoteShipping(
  location: ShippingLocation,
  options: { freeShipping?: boolean } = {}
): ShippingQuote | null {
  const zone = resolveShippingZone(location);
  if (!zone) return null;
  const listFeeCop = SHIPPING_FEES_COP[zone];
  const waived = Boolean(options.freeShipping);
  return {
    zone,
    feeCop: waived ? 0 : listFeeCop,
    listFeeCop,
    waivedByCoupon: waived,
    label: SHIPPING_ZONE_LABEL[zone],
    eta: SHIPPING_ETA[zone],
  };
}

export type CheckoutPaymentMethod = "cod" | "manual" | "wompi";

/**
 * Medios que el checkout ofrece para una zona.
 * Contraentrega solo en el Valle de Aburrá; Wompi solo si está encendido.
 */
export function allowedPaymentMethods(
  zone: ShippingZone | null,
  flags: { wompiEnabled: boolean; manualEnabled: boolean }
): CheckoutPaymentMethod[] {
  if (!zone) return [];
  const methods: CheckoutPaymentMethod[] = [];
  if (zone === "valle_aburra") methods.push("cod");
  if (flags.manualEnabled) methods.push("manual");
  if (flags.wompiEnabled) methods.push("wompi");
  return methods;
}

export const OUT_OF_COVERAGE_MESSAGE =
  "Por ahora despachamos solo dentro de Colombia.";

function formatCopPlain(value: number): string {
  return `$${value.toLocaleString("es-CO")}`;
}

/** Una línea de política para el Inspector, emails y textos legales. */
export function describeShippingAndPaymentPolicy(): string {
  const cities = COD_VALLE_ABURRA_CITY_LABELS.join(", ");
  return [
    `Envío Valle de Aburrá (${cities}): ${formatCopPlain(SHIPPING_FEES_COP.valle_aburra)}, ${SHIPPING_ETA.valle_aburra}; pago contraentrega o transferencia.`,
    `Envío resto de Colombia: ${formatCopPlain(SHIPPING_FEES_COP.national)}, ${SHIPPING_ETA.national}; pago anticipado por transferencia bancaria con comprobante (no hay contraentrega fuera del Valle de Aburrá).`,
    "La transferencia se confirma cuando el equipo ve el dinero en la cuenta; el pedido se despacha después de esa verificación.",
  ].join(" ");
}
