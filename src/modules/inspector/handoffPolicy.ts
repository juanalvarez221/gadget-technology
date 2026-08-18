/**
 * Escalation policy for El Inspector → human (WhatsApp).
 * Pure rules: no I/O. Used after deterministic/LLM replies.
 */

export type HandoffReason =
  | "human_requested"
  | "model_escalate"
  | "policy_dispute"
  | "payment_order"
  | "out_of_scope"
  | "low_confidence"
  | "repeated_miss"
  | "frustration";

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

const FRUSTRATION_PATTERNS =
  /\b(no\s+entend[eé]s|no\s+sirve|in[uú]til|est[uú]pido|malo\s+el\s+bot|siempre\s+lo\s+mismo|ya\s+te\s+dije|no\s+me\s+ayud)\b/i;

const OUT_OF_SCOPE_PATTERNS =
  /\b(iphone|samsung\s+galaxy\s+s\d|play\s*station|xbox|nintendo|auto|moto|alquiler|empleo|trabajo|curriculum|cita\s+m[eé]dica)\b/i;

const LABELS: Record<HandoffReason, string> = {
  human_requested: "Pediste hablar con una persona",
  model_escalate: "Conviene un asesor humano para cerrar bien",
  policy_dispute: "Tema de garantía, devolución o reclamo",
  payment_order: "Tema de pago, pedido o envío",
  out_of_scope: "Fuera del catálogo de la tienda",
  low_confidence: "No tengo suficiente certeza con el catálogo",
  repeated_miss: "No logré resolver tu consulta con claridad",
  frustration: "Prefiero pasarte con el equipo",
};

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
  /** Consecutive weak turns in this session (caller tracks) */
  weakTurnStreak?: number;
}): HandoffDecision {
  const text = input.userText.trim();
  const weak = input.weakTurnStreak ?? 0;
  const products = input.productIds?.length ?? 0;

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

  if (input.modelEscalate && products === 0) {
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
    input.source !== "deterministic"
  ) {
    return {
      escalate: true,
      reason: "low_confidence",
      label: LABELS.low_confidence,
    };
  }

  // After several weak turns (no products, fallback/openai vague), escalate.
  if (weak >= 2 && products === 0) {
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
}): boolean {
  const products = input.productIds?.length ?? 0;
  if (products > 0) return false;
  if (input.source === "deterministic") {
    // Deterministic greets/help aren't "misses"
    const c = input.content.toLowerCase();
    if (c.includes("hola") || c.includes("puedo ayudarte") || c.includes("orient"))
      return false;
  }
  return true;
}
