/**
 * Deterministic-first intent routing for El Inspector.
 *
 * - Social / meta intents → always local (fast, free).
 * - Advisory intents → LLM when a provider is configured; else local engine.
 * - Unknown / complex → LLM when available; else local fallback.
 *
 * Note: this module must stay free of `server-only` (used by offline evals).
 */
import {
  adviseAsInspector,
  detectInspectorIntent,
  type InspectorContext,
  type InspectorReply,
  type Intent,
} from "@/lib/inspectorEngine";
import {
  isCatalogGroundedFollowUp,
  resolveFocusedProduct,
  resolveMentionedProducts,
} from "@/modules/inspector/focusedProduct";
import { requestedSpareKind } from "@/lib/inspectorCatalogFit";

export type RouterDecision =
  | {
      mode: "deterministic";
      intent: Intent;
      reply: InspectorReply;
    }
  | {
      mode: "llm";
      intent: Intent;
    };

/** Always answered locally. no need for a model. */
const LOCAL_ONLY_INTENTS: ReadonlySet<Intent> = new Set([
  "greet",
  "thanks",
  "help",
  "contact",
  "store",
]);

/**
 * Purchase / catalog advice. prefer LLM for expert quality when keys exist.
 * Offline / no-key → deterministic engine (evals + cost safety).
 */
const ADVISORY_INTENTS: ReadonlySet<Intent> = new Set([
  "catalog",
  "budget",
  "compare",
  "complement",
  "product",
  "category",
  "setup",
  "fallback",
]);

function isCloudLlmAvailable(): boolean {
  const raw = (process.env.AI_ENABLED ?? "auto").trim().toLowerCase();
  if (raw === "off" || raw === "0" || raw === "false" || raw === "no") {
    return false;
  }
  if (process.env.GROQ_API_KEY?.trim()) return true;
  if (process.env.GEMINI_API_KEY?.trim()) return true;

  const mode = (process.env.AI_LLM_PROVIDER ?? "auto").trim().toLowerCase();
  if (mode === "openai" && process.env.OPENAI_API_KEY?.trim()) return true;
  if (mode === "gemini" && process.env.GEMINI_API_KEY?.trim()) return true;

  const fallback = (process.env.INSPECTOR_LLM_FALLBACK ?? "").trim().toLowerCase();
  const extraCloud =
    fallback === "1" || fallback === "true" || fallback === "on" || fallback === "yes";
  if (!extraCloud) return false;
  return Boolean(
    process.env.OPENAI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim()
  );
}

export function canAnswerDeterministically(intent: Intent): boolean {
  return LOCAL_ONLY_INTENTS.has(intent) || ADVISORY_INTENTS.has(intent);
}

/**
 * Route a user utterance.
 * Prefer cloud LLM for advisory turns when Groq/Gemini/OpenAI is enabled.
 */
export function routeInspectorQuery(
  userText: string,
  context: InspectorContext = {}
): RouterDecision {
  const intent = detectInspectorIntent(userText);

  if (LOCAL_ONLY_INTENTS.has(intent)) {
    return {
      mode: "deterministic",
      intent,
      reply: adviseAsInspector(userText, context),
    };
  }

  const blob = [...(context.recentUserTexts ?? []), userText].join("\n");
  const focused = resolveFocusedProduct({
    latestUserText: userText,
    conversationBlob: blob,
    lastProductIds: context.lastProductIds,
  });
  const namedNow = resolveMentionedProducts(userText, { limit: 1 });
  // Comparar o armar combo razona sobre varios productos: no es una ficha suelta.
  const multiProduct = intent === "compare" || intent === "complement";
  if (
    focused &&
    !multiProduct &&
    !requestedSpareKind(userText) &&
    (isCatalogGroundedFollowUp(userText) || namedNow.length === 1)
  ) {
    return {
      mode: "deterministic",
      intent: "product",
      reply: adviseAsInspector(userText, context),
    };
  }

  if (ADVISORY_INTENTS.has(intent) && isCloudLlmAvailable()) {
    return { mode: "llm", intent };
  }

  if (canAnswerDeterministically(intent)) {
    return {
      mode: "deterministic",
      intent,
      reply: adviseAsInspector(userText, context),
    };
  }

  return { mode: "llm", intent };
}
