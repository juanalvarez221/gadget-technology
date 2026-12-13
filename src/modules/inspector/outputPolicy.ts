/**
 * Capa de política: el LLM propone; el código decide.
 * - productIds solo si discovery.allowProducts y el slug existe y es vendible.
 * - escalate lo cierra evaluateHandoff, no el modelo.
 * - Recambios no se cuelan como portátiles.
 * - Slugs fuera de la categoría anclada se eliminan.
 * - Slugs alucinados se eliminan del JSON y del texto.
 * - No contrastar “equipo nuevo” (hoy todo el surtido público es nuevo).
 */
import type { Product } from "@/data/products";
import { getProductBySlug } from "@/data/products";
import { isPubliclySellable } from "@/lib/catalog/commercePolicy";
import { getRuntimeProductBySlug } from "@/lib/catalog/runtime";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";
import type { DiscoveryAssessment } from "@/modules/inspector/discovery";
import type { InspectorAiJson } from "@/modules/inspector/schemas";
import { polishAdvisorContent } from "@/modules/inspector/voice";

function resolveCatalogProduct(slug: string): Product | undefined {
  return getRuntimeProductBySlug(slug) ?? getProductBySlug(slug);
}

export interface PolicyInput {
  proposed: InspectorAiJson;
  conversationBlob: string;
  discovery: DiscoveryAssessment;
  lastProductIds?: string[];
}

export interface PolicyOutput {
  content: string;
  productIds: string[];
  /** Propuesta del modelo; evaluateHandoff decide de verdad. */
  modelEscalate: boolean;
  confidence?: number;
  droppedSlugs: string[];
  unsellableSlugs: string[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function stripDroppedMentions(content: string, dropped: string[]): string {
  if (dropped.length === 0) return content.trim();
  let next = content;
  for (const slug of dropped) {
    next = next.replace(new RegExp(`\\b${escapeRegExp(slug)}\\b`, "gi"), "");
  }
  return next
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Quita frases que contrastan “preferís un equipo nuevo” u ofrecen 2da.
 * Hoy el surtido público es solo nuevo: ese contraste siempre es falso.
 */
export function stripFalseNewContrast(
  content: string,
  productIds: string[] = []
): string {
  void productIds;
  let next = content;

  next = next.replace(
    /\b[Ss]i\s+pref\w+\s+(?:un\s+)?equipo\s+nuevo[,:]?\s*/gi,
    ""
  );
  next = next.replace(
    /\b[Ss]i\s+quer\w*\s+(?:algo|un\s+equipo)\s+nuevo[,:]?\s*/gi,
    ""
  );
  next = next.replace(
    /\bla alternativa\s+(?:es\s+)?(?:un\s+)?equipo\s+nuevo\b/gi,
    "la alternativa"
  );
  next = next.replace(/\b(?:opci[oó]n|alternativa)\s+nueva\b/gi, "alternativa");
  next = next.replace(
    /\b(?:equipo|port[aá]til|monitor|producto)\s+reacondicionad[oa]s?\b/gi,
    "equipo"
  );
  next = next.replace(
    /\b(?:de\s+)?(?:segunda|2da|2\s*ª)\s+(?:mano|en\s+muy\s+buen\s+estado)?\b/gi,
    ""
  );

  return next
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\.\s+([a-záéíóúñü])/g, (_, ch: string) => `. ${ch.toUpperCase()}`)
    .trim();
}

function isSellableCatalogProduct(product: Product | undefined): boolean {
  return Boolean(product && isPubliclySellable(product));
}

/**
 * Filtra slugs propuestos. Nunca inventa IDs nuevos.
 */
export function sanitizeProposedProductIds(
  proposed: string[],
  _conversationBlob: string,
  allowProducts: boolean,
  lockedCategory: string | null = null
): { kept: string[]; dropped: string[]; unsellable: string[] } {
  if (!allowProducts) {
    return { kept: [], dropped: [...proposed], unsellable: [] };
  }

  const allowed = validProductSlugs();
  const dropped: string[] = [];
  const unsellable: string[] = [];
  const kept: string[] = [];
  const category = lockedCategory;
  const laptopQuery = category === "portatiles";

  for (const raw of proposed) {
    const slug = raw.trim();
    if (!slug) continue;
    if (kept.includes(slug)) continue;
    if (!allowed.has(slug)) {
      dropped.push(slug);
      continue;
    }
    const product = resolveCatalogProduct(slug);
    if (!product) {
      dropped.push(slug);
      continue;
    }
    if (category && product.category !== category) {
      dropped.push(slug);
      continue;
    }
    if (laptopQuery && !isCompleteLaptop(product)) {
      dropped.push(slug);
      continue;
    }
    if (!isSellableCatalogProduct(product)) {
      unsellable.push(slug);
      continue;
    }
    kept.push(slug);
    if (kept.length >= 4) break;
  }

  return { kept, dropped, unsellable };
}

export function applyInspectorOutputPolicy(input: PolicyInput): PolicyOutput {
  const { proposed, discovery } = input;
  const { kept, dropped, unsellable } = sanitizeProposedProductIds(
    proposed.productIds,
    input.conversationBlob,
    discovery.allowProducts,
    discovery.lockedCategory
  );

  let productIds = kept;
  if (
    discovery.phase === "product_qa" &&
    discovery.focusedProductSlug &&
    discovery.allowProducts
  ) {
    const focused = discovery.focusedProductSlug;
    const allowed = validProductSlugs();
    if (allowed.has(focused) && isSellableCatalogProduct(resolveCatalogProduct(focused))) {
      productIds = [focused];
      for (const slug of kept) {
        if (slug !== focused && !dropped.includes(slug)) dropped.push(slug);
      }
    }
  }

  let content = stripDroppedMentions(proposed.content, dropped);
  content = stripFalseNewContrast(content, productIds);
  content = content.replace(/```[\s\S]*?```/g, "").trim();
  content = polishAdvisorContent(content);

  if (!content) {
    content =
      "No me quedó claro del todo. Contame qué buscás (por ejemplo monitor o portátil), para qué lo usás y, si tenés, un tope en COP.";
  }

  return {
    content,
    productIds,
    modelEscalate: proposed.escalate === true,
    confidence: proposed.confidence,
    droppedSlugs: dropped,
    unsellableSlugs: unsellable,
  };
}
