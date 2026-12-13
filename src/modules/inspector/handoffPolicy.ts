import {
  SELL_REFURBISHED,
  wantsRefurbishedEquipment,
} from "@/lib/catalog/commercePolicy";

/**
 * Escalation policy for El Inspector → human (WhatsApp).
 * Pure rules: no I/O. Used after deterministic/LLM replies.
 *
 * WhatsApp is a last resort: explicit human request, real disputes,
 * clear frustration that the chat is not helping, or several failed
 * recommend turns after the catalog was already open.
 */

export type HandoffReason =
  | "human_requested"
  | "model_escalate"
  | "policy_dispute"
  | "payment_order"
  | "out_of_scope"
  | "low_confidence"
  | "repeated_miss"
  | "frustration"
  | "refurbished_paused";

export interface HandoffDecision {
  escalate: boolean;
  reason?: HandoffReason;
  /** Short Spanish label for UI / WhatsApp preamble */
  label: string;
}

const HUMAN_PATTERNS =
  /\b(wa\.me|humano|asesor\s+real|persona\s+real|hablar\s+con\s+alguien|atenci[oó]n\s+humana|canales?\s+de\s+atenci[oó]n|llamar|llamame|llámame|operador|vendedor|pasame\s+(a\s+)?whatsapp|continuar\s+(por\s+)?whatsapp|hablar\s+por\s+whatsapp)\b/i;

const WHATSAPP_BARE = /\bwhatsapp\b/i;

const POLICY_PATTERNS =
  /\b(reembolso|devoluci[oó]n|garant[ií]a|reclamo|queja|demanda|estafa|fraude|abogado|superintendencia|sic\b|defensor)\b/i;

const PAYMENT_PATTERNS =
  /\b(pago\s+fall[oó]|no\s+me\s+cobr|cobro\s+doble|wompi|factura\s+err|pedido\s+perd|no\s+lleg[oó]|tracking|env[ií]o\s+perd)\b/i;

/** User says the chat is not resolving their case. not a normal clarifying reply. */
const FRUSTRATION_PATTERNS =
  /\b(no\s+entend[eé]s|no\s+sirve\s+(esto|el\s+chat|el\s+bot)|in[uú]til|est[uú]pido|malo\s+el\s+bot|siempre\s+lo\s+mismo|ya\s+te\s+dije|no\s+me\s+est[aá]s\s+ayud|no\s+est[aá]s\s+resolv|mejor\s+hablo\s+con\s+(un|una|el)|pasame\s+con\s+(un|una|el)\s+(asesor|humano|vendedor))\b/i;

/** Truly out of the store. not “trabajo/estudio” as laptop use-cases. */
const OUT_OF_SCOPE_PATTERNS =
  /\b(iphone|samsung\s+galaxy\s+s\d|play\s*station|xbox|nintendo|auto|moto|alquiler\s+de\s+(auto|moto|apto)|busco\s+empleo|oferta\s+de\s+empleo|hoja\s+de\s+vida|curriculum|cita\s+m[eé]dica)\b/i;

const LABELS: Record<HandoffReason, string> = {
  human_requested: "Pediste hablar con una persona",
  model_escalate: "Conviene un asesor humano para cerrar bien",
  policy_dispute: "Tema de garantía, devolución o reclamo",
  payment_order: "Tema de pago, pedido o envío",
  out_of_scope: "Fuera del catálogo de la tienda",
  low_confidence: "No tengo suficiente certeza con el catálogo",
  repeated_miss: "No logré resolver tu consulta con claridad",
  frustration: "Preferís que te atienda el equipo",
  refurbished_paused:
    "Consulta por equipo de segunda / reacondicionado desde la web",
};

/** Weak recommend turns before offering WhatsApp for “repeated miss”. */
export const REPEATED_MISS_THRESHOLD = 4;

export function labelForHandoffReason(reason: HandoffReason): string {
  return LABELS[reason];
}

function wantsHumanChannel(text: string): boolean {
  // "WhatsApp Web" as a laptop use-case must not force escalation.
  if (/whatsapp\s+web/i.test(text)) {
    return /\b(humano|asesor\s+real|persona\s+real|hablar\s+con\s+alguien|vendedor|operador)\b/i.test(
      text
    );
  }
  return HUMAN_PATTERNS.test(text) || WHATSAPP_BARE.test(text);
}

function includesAny(text: string, re: RegExp): boolean {
  return re.test(text);
}

/**
 * Decide if this turn should offer WhatsApp handoff.
 */
export function evaluateHandoff(input: {
  userText: string;
  replyContent: string;
  productIds?: string[];
  source: "deterministic" | "groq" | "openai" | "gemini" | "fallback";
  /** Model-reported escalate flag */
  modelEscalate?: boolean;
  /** 0–1 from model when present */
  confidence?: number;
  /** Consecutive weak RECOMMEND turns (caller tracks) */
  weakTurnStreak?: number;
  /** Discovery already opened the catalog for this turn */
  allowProducts?: boolean;
  /** How many SKUs were injected into tools (0 = real empty pool) */
  catalogCandidateCount?: number;
}): HandoffDecision {
  const text = input.userText.trim();
  const weak = input.weakTurnStreak ?? 0;
  const products = input.productIds?.length ?? 0;
  const allowProducts = input.allowProducts !== false;
  const catalogCandidates = input.catalogCandidateCount ?? 0;

  if (!SELL_REFURBISHED && wantsRefurbishedEquipment(text)) {
    return {
      escalate: true,
      reason: "refurbished_paused",
      label: LABELS.refurbished_paused,
    };
  }

  if (wantsHumanChannel(text)) {
    return {
      escalate: true,
      reason: "human_requested",
      label: LABELS.human_requested,
    };
  }

  if (includesAny(text, POLICY_PATTERNS)) {
    return {
      escalate: true,
      reason: "policy_dispute",
      label: LABELS.policy_dispute,
    };
  }

  if (includesAny(text, PAYMENT_PATTERNS)) {
    return {
      escalate: true,
      reason: "payment_order",
      label: LABELS.payment_order,
    };
  }

  if (includesAny(text, FRUSTRATION_PATTERNS)) {
    return {
      escalate: true,
      reason: "frustration",
      label: LABELS.frustration,
    };
  }

  if (includesAny(text, OUT_OF_SCOPE_PATTERNS) && products === 0) {
    return {
      escalate: true,
      reason: "out_of_scope",
      label: LABELS.out_of_scope,
    };
  }

  // Model escalate is advisory only when we actually had nothing to show.
  if (
    input.modelEscalate &&
    products === 0 &&
    allowProducts &&
    catalogCandidates === 0
  ) {
    return {
      escalate: true,
      reason: "model_escalate",
      label: LABELS.model_escalate,
    };
  }

  if (
    typeof input.confidence === "number" &&
    input.confidence < 0.35 &&
    products === 0 &&
    allowProducts &&
    catalogCandidates === 0 &&
    input.source !== "deterministic"
  ) {
    return {
      escalate: true,
      reason: "low_confidence",
      label: LABELS.low_confidence,
    };
  }

  // Only after several failed recommend turns with an open catalog and no SKUs.
  if (
    weak >= REPEATED_MISS_THRESHOLD &&
    products === 0 &&
    allowProducts &&
    catalogCandidates === 0
  ) {
    return {
      escalate: true,
      reason: "repeated_miss",
      label: LABELS.repeated_miss,
    };
  }

  return { escalate: false, label: "" };
}

/** Append a short handoff nudge if the reply doesn't already mention WhatsApp. */
export function appendHandoffNudge(content: string, label: string): string {
  if (/whatsapp/i.test(content)) return content;
  return `${content.trim()}\n\nSi preferís, el equipo te atiende por WhatsApp (${label.toLowerCase()}).`;
}

export function isWeakAdvisorTurn(input: {
  productIds?: string[];
  source: string;
  content: string;
  /** If false (DISCOVER/BUDGET), clarifying questions are not misses. */
  allowProducts?: boolean;
  discoveryPhase?: string;
}): boolean {
  if (input.allowProducts === false) return false;
  if (
    input.discoveryPhase === "discover" ||
    input.discoveryPhase === "budget"
  ) {
    return false;
  }

  const products = input.productIds?.length ?? 0;
  if (products > 0) return false;
  if (input.source === "deterministic") {
    const c = input.content.toLowerCase();
    if (
      c.includes("hola") ||
      c.includes("puedo ayudarte") ||
      c.includes("orient")
    ) {
      return false;
    }
  }
  return true;
}
