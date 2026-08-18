/**
 * Contrato de salida del Inspector.
 * El LLM puede devolver basura; Zod + sanitización dejan un JSON usable
 * o lanzan para disparar un reintento silencioso.
 */
import { z } from "zod";
import type { InspectorAiJson } from "@/modules/inspector/schemas";

const InspectorAiJsonSchema = z.object({
  content: z.string().min(1).max(6000),
  productIds: z.array(z.string().min(1).max(160)).max(4).optional().default([]),
  escalate: z.boolean().optional(),
  confidence: z.number().min(0).max(1).optional(),
  handoffReason: z.string().max(120).nullable().optional(),
});

export class InspectorJsonContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InspectorJsonContractError";
  }
}

/** Quita fences, prefacios tipo “Sure, here is your json” y texto alrededor. */
export function extractJsonCandidate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);

  return trimmed;
}

export function stripModelPreamble(content: string): string {
  return content
    .replace(/^\s*(sure[,.]?\s+)?here is (your |the )json[:\s]*/i, "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .replace(/^\s*json\s*[:=]\s*/i, "")
    .trim();
}

function looksLikeJsonBlob(text: string): boolean {
  const t = text.trim();
  return t.startsWith("{") && t.includes('"content"');
}

export function parseInspectorJsonContract(raw: string): InspectorAiJson {
  const candidate = extractJsonCandidate(raw);
  if (!candidate) {
    throw new InspectorJsonContractError("Respuesta del modelo vacía");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new InspectorJsonContractError("Respuesta del modelo no es JSON válido");
  }

  const result = InspectorAiJsonSchema.safeParse(parsed);
  if (!result.success) {
    throw new InspectorJsonContractError("JSON del Inspector no cumple el contrato");
  }

  let content = stripModelPreamble(result.data.content);
  if (looksLikeJsonBlob(content)) {
    try {
      const nested = InspectorAiJsonSchema.safeParse(JSON.parse(content));
      if (nested.success) content = stripModelPreamble(nested.data.content);
    } catch {
      /* keep stripped content */
    }
  }

  if (!content) {
    throw new InspectorJsonContractError("content vacío tras sanitizar");
  }

  const productIds = result.data.productIds
    .map((id) => id.trim())
    .filter(Boolean)
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, 4);

  return {
    content,
    productIds,
    escalate: result.data.escalate === true,
    confidence: result.data.confidence,
    handoffReason: result.data.handoffReason ?? undefined,
  };
}
