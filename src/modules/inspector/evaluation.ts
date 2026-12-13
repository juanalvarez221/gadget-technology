/**
 * Clasificación pura de turnos débiles del Inspector (sin I/O).
 * El persistidor y el script semanal reutilizan esta capa.
 */

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export type WeakTurnFailureKind =
  | "no_stock"
  | "phase_logic"
  | "hallucination"
  | "ambiguous_compare"
  | "no_catalog_match"
  | "discovery_incomplete"
  | "off_category"
  | "unknown";

export const WEAK_TURN_FAILURE_KINDS: readonly WeakTurnFailureKind[] = [
  "no_stock",
  "phase_logic",
  "hallucination",
  "ambiguous_compare",
  "no_catalog_match",
  "discovery_incomplete",
  "off_category",
  "unknown",
];

export interface WeakTurnInput {
  userText: string;
  replyContent: string;
  intent?: string;
  source?: string;
  productIds?: string[];
  droppedSlugs?: string[];
  unsellableSlugs?: string[];
  allowProducts?: boolean;
  discoveryPhase?: string;
  weakTurnStreak: number;
  /** Cliente corrigió categoría / off-topic. */
  isCorrection?: boolean;
  lockedCategory?: string | null;
}

export interface WeakTurnClassification {
  kind: WeakTurnFailureKind;
  needsContext: boolean;
  topicKey: string;
  reason: string;
}

export function topicKeyFromText(text: string, fallback = "general"): string {
  const slug = slugify(text).slice(0, 80);
  return slug || fallback;
}

export function classifyWeakTurn(input: WeakTurnInput): WeakTurnClassification {
  const dropped = input.droppedSlugs ?? [];
  const unsellable = input.unsellableSlugs ?? [];
  const products = input.productIds?.length ?? 0;
  const content = input.replyContent.toLowerCase();
  const topicKey = topicKeyFromText(
    input.lockedCategory
      ? `${input.lockedCategory} ${input.userText}`
      : input.userText
  );

  if (input.isCorrection) {
    return {
      kind: "off_category",
      needsContext: true,
      topicKey: input.lockedCategory
        ? `stay-on-${input.lockedCategory}`
        : topicKey,
      reason: "Cliente corrigió categoría o productos fuera de pedido",
    };
  }

  if (dropped.length > 0) {
    return {
      kind: "hallucination",
      needsContext: false,
      topicKey,
      reason: `Slugs fuera de catálogo: ${dropped.slice(0, 4).join(", ")}`,
    };
  }

  if (unsellable.length > 0 || /\bagotad/.test(content)) {
    return {
      kind: "no_stock",
      needsContext: false,
      topicKey,
      reason: "Consulta sobre producto sin existencias vendibles",
    };
  }

  if (input.allowProducts === false) {
    return {
      kind: "phase_logic",
      needsContext: input.discoveryPhase === "discover",
      topicKey,
      reason: "Fase de discovery/budget: el modelo no debía recomendar SKUs",
    };
  }

  if (input.intent === "compare" && products === 0) {
    return {
      kind: "ambiguous_compare",
      needsContext: false,
      topicKey,
      reason: "Comparación sin par ancla en el hilo",
    };
  }

  if (
    input.discoveryPhase === "discover" ||
    input.discoveryPhase === "budget"
  ) {
    return {
      kind: "discovery_incomplete",
      needsContext: true,
      topicKey,
      reason: `Fase ${input.discoveryPhase} sin catálogo abierto`,
    };
  }

  if (products === 0) {
    return {
      kind: "no_catalog_match",
      needsContext: true,
      topicKey,
      reason: "No hubo match vendible en catálogo para una consulta de asesoría",
    };
  }

  return {
    kind: "unknown",
    needsContext: false,
    topicKey,
    reason: "Turno débil sin categoría más específica",
  };
}
