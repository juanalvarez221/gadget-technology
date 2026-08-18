/**
 * Capa de política: el LLM propone; el código decide.
 * - productIds solo si discovery.allowProducts y el slug existe y es vendible.
 * - escalate lo cierra evaluateHandoff, no el modelo.
 * - Recambios no se cuelan como portátiles.
 * - Slugs alucinados se eliminan del JSON y del texto.
 */
import type { Product } from "@/data/products";
import { getRuntimeProductBySlug } from "@/lib/catalog/runtime";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
import { canSellProduct } from "@/lib/inventoryAvailability";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";
import { detectCategoryHint } from "@/modules/inspector/discovery";
import type { DiscoveryAssessment } from "@/modules/inspector/discovery";
import type { InspectorAiJson } from "@/modules/inspector/schemas";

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

function isSellableCatalogProduct(product: Product | undefined): boolean {
  if (!product) return false;
  return canSellProduct(product);
}

/**
 * Filtra slugs propuestos. Nunca inventa IDs nuevos.
 */
export function sanitizeProposedProductIds(
  proposed: string[],
  conversationBlob: string,
  allowProducts: boolean
): { kept: string[]; dropped: string[]; unsellable: string[] } {
  if (!allowProducts) {
    return { kept: [], dropped: [...proposed], unsellable: [] };
  }

  const allowed = validProductSlugs();
  const dropped: string[] = [];
  const unsellable: string[] = [];
  const kept: string[] = [];
  const laptopQuery = detectCategoryHint(conversationBlob) === "portatiles";

  for (const raw of proposed) {
    const slug = raw.trim();
    if (!slug) continue;
    if (kept.includes(slug)) continue;
    if (!allowed.has(slug)) {
      dropped.push(slug);
      continue;
    }
    const product = getRuntimeProductBySlug(slug);
    if (!product) {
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

function outOfStockCopy(slugs: string[]): string {
  const names = slugs
    .map((slug) => getRuntimeProductBySlug(slug)?.name ?? slug)
    .slice(0, 2);
  const label = names.join(" y ");
  return `${label} está agotado. No hay reposición inmediata en catálogo; si querés, te oriento con una alternativa disponible o te paso con el equipo.`;
}

export function applyInspectorOutputPolicy(input: PolicyInput): PolicyOutput {
  const { proposed, conversationBlob, discovery } = input;
  const { kept, dropped, unsellable } = sanitizeProposedProductIds(
    proposed.productIds,
    conversationBlob,
    discovery.allowProducts
  );

  let content = stripDroppedMentions(proposed.content, dropped);
  content = content.replace(/```[\s\S]*?```/g, "").trim();

  if (unsellable.length > 0 && kept.length === 0) {
    content = outOfStockCopy(unsellable);
  }

  if (!content) {
    content =
      "No pude armar una recomendación clara con el catálogo. Contame categoría, uso y un tope en COP.";
  }

  return {
    content,
    productIds: kept,
    modelEscalate: proposed.escalate === true,
    confidence: proposed.confidence,
    droppedSlugs: dropped,
    unsellableSlugs: unsellable,
  };
}
