/**
 * Legacy OpenAI helper. Prefer `@/modules/inspector` orchestrator.
 * Kept for fixtures / tests — does NOT inject the full catalog.
 */
import {
  callInspectorOpenAI,
  type OpenAiCallResult,
} from "@/modules/inspector/orchestrator";
import {
  formatToolBundleForPrompt,
  gatherToolsForQuery,
} from "@/modules/inspector/tools";
import type {
  InspectorChatTurn,
  InspectorOrchestratorRequest,
} from "@/modules/inspector/schemas";
import type { InspectorReply } from "@/lib/inspectorEngine";

export type { InspectorChatTurn };
export type { InspectorChatRole } from "@/modules/inspector/schemas";

export interface InspectorAiRequest {
  messages: InspectorChatTurn[];
  lastProductIds?: string[];
}

/**
 * @deprecated Use `runInspectorOrchestrator`. Tool-scoped context only (no full catalog).
 */
export async function adviseWithOpenAI(
  request: InspectorAiRequest
): Promise<InspectorReply> {
  const latest =
    [...request.messages].reverse().find((m) => m.role === "user")?.content ??
    "";
  const tools = gatherToolsForQuery(latest, request.lastProductIds ?? []);
  const toolContext = formatToolBundleForPrompt(tools);
  const result: OpenAiCallResult = await callInspectorOpenAI(
    request as InspectorOrchestratorRequest,
    toolContext
  );
  return {
    content: result.reply.content,
    productIds:
      result.reply.productIds.length > 0 ? result.reply.productIds : undefined,
  };
}
