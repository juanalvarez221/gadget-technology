/**
 * Deterministic-first intent routing for El Inspector.
 * Reuses inspectorEngine for known intents; defers only "fallback" to the LLM.
 */
import {
  adviseAsInspector,
  detectInspectorIntent,
  type InspectorContext,
  type InspectorReply,
  type Intent,
} from "@/lib/inspectorEngine";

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

const DETERMINISTIC_INTENTS: ReadonlySet<Intent> = new Set([
  "greet",
  "thanks",
  "help",
  "catalog",
  "budget",
  "compare",
  "complement",
  "product",
  "category",
  "setup",
]);

export function canAnswerDeterministically(intent: Intent): boolean {
  return DETERMINISTIC_INTENTS.has(intent);
}

/**
 * Route a user utterance: answer locally when intent is known, else signal LLM.
 */
export function routeInspectorQuery(
  userText: string,
  context: InspectorContext = {}
): RouterDecision {
  const intent = detectInspectorIntent(userText);

  if (canAnswerDeterministically(intent)) {
    return {
      mode: "deterministic",
      intent,
      reply: adviseAsInspector(userText, context),
    };
  }

  return { mode: "llm", intent };
}
