import { describeShippingAndPaymentPolicy } from "@/lib/commerce/shipping";
import type { Product } from "@/data/products";
import { getRuntimeCategories, getRuntimeProducts } from "@/lib/catalog/runtime";
import { storefrontCategoryForProduct, visualTypeOf } from "@/lib/catalog/productKind";
import { formatMoney } from "@/lib/formatMoney";
import { STORE_PROMISES, STORE_LINES, SITE_NAME, AGENT_NAME } from "@/lib/constants";
import { formatBusinessStorefrontLine } from "@/lib/seo/business";

/** Compact one-line product for tool / prompt context (not full catalog dumps). */
export function compactProduct(p: Product): string {
  const visual = visualTypeOf(p);
  const specs = [
    p.filterSpecs.ramGb ? `RAM ${p.filterSpecs.ramGb}GB` : null,
    p.filterSpecs.dedicatedGpu
      ? `GPU dedicada${p.filterSpecs.gpuFamily ? ` (${p.filterSpecs.gpuFamily})` : ""}`
      : visual === "laptop" || visual === "aio"
        ? "iGPU"
        : null,
    p.filterSpecs.screenInches ? `${p.filterSpecs.screenInches}"` : null,
    p.filterSpecs.screenHz ? `${p.filterSpecs.screenHz}Hz` : null,
    p.filterSpecs.resolution ? p.filterSpecs.resolution : null,
    ...p.specsHighlight.slice(0, 3),
  ]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 5)
    .join("; ");

  const pairs =
    p.compatibleWith
      ?.slice(0, 3)
      .map((c) => `${c.slug} (${c.reason})`)
      .join(" | ") ??
    (p.combo ? `${p.combo.slug} (${p.combo.note})` : "");

  return [
    `slug=${p.slug}`,
    `name=${p.name}`,
    `brand=${p.brand}`,
    `cat=${p.category}`,
    `vitrina=${storefrontCategoryForProduct(p)}`,
    `tipo=${visual}`,
    `condicion=nuevo`,
    `price=${p.price} (${formatMoney(p.price)})`,
    `estado=disponible`,
    `uso=${p.usageProfile}`,
    `certeza=${p.certainty}`,
    `perfil=${p.certaintyProfile}`,
    specs ? `specs=${specs}` : null,
    `veredicto=${p.verdict}`,
    p.forWho.length ? `para=${p.forWho.join("; ")}` : null,
    p.notForWho.length ? `no_para=${p.notForWho.join("; ")}` : null,
    pairs ? `complementa=${pairs}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Catálogo compacto para el system prompt del Inspector. */
export function buildCatalogBlock(catalog: Product[] = getRuntimeProducts()): string {
  return catalog.map(compactProduct).join("\n");
}

export function buildStorePoliciesBlock(): string {
  return [
    `Tienda: ${SITE_NAME}. Asesor: ${AGENT_NAME}.`,
    `Líneas: ${STORE_LINES.newGear}; ${STORE_LINES.tablets}.`,
    `Promesas: ${STORE_PROMISES.shipping}; ${STORE_PROMISES.warranty}; ${STORE_PROMISES.payments}; ${STORE_PROMISES.support}.`,
    describeShippingAndPaymentPolicy(),
    "Hoy NO hay pago con tarjeta, PSE ni Wompi en la web (pausado). Si preguntan por tarjeta o cuotas: decilo con claridad y ofrecé transferencia o contraentrega en el Valle de Aburrá.",
    "El cliente puede seguir su pedido y subir el comprobante en /pedido con la referencia y su cédula.",
    "Garantía del fabricante en equipos nuevos. De momento no vendemos reacondicionados / 2da: si preguntan, decilo y ofrecé la mejor opción nueva.",
    "También vendemos tablets; orientar por uso (estudio, trabajo, multimedia) y presupuesto.",
    `Punto físico: ${formatBusinessStorefrontLine()}`,
    "WhatsApp: si piden canal humano, pasá el enlace wa.me con el contexto de la necesidad (uso + presupuesto + productos vistos). No inventes otro número.",
    "Cuotas: la web no financia; no inventes tasas ni planes de crédito.",
  ].join("\n");
}

export function buildCategoriesBlock(): string {
  return getRuntimeCategories()
    .map((c) => `${c.slug}: ${c.name}. ${c.insight}`)
    .join("\n");
}

export function validProductSlugs(catalog: Product[] = getRuntimeProducts()): Set<string> {
  return new Set(catalog.map((p) => p.slug));
}
