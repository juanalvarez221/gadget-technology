import type { Intent } from "@/lib/inspectorEngine";

export type InspectorChatRole = "user" | "advisor";

export interface InspectorChatTurn {
  role: InspectorChatRole;
  content: string;
}

export interface InspectorOrchestratorRequest {
  messages: InspectorChatTurn[];
  lastProductIds?: string[];
}

export type InspectorSource = "deterministic" | "openai" | "fallback";

export interface InspectorUsageLog {
  sessionHash: string;
  source: InspectorSource;
  intent: Intent;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  costUsdEstimate?: number;
  model?: string;
}

export interface InspectorOrchestratorResult {
  content: string;
  productIds?: string[];
  source: InspectorSource;
  intent: Intent;
  warning?: string;
  usage?: InspectorUsageLog;
}

export interface InspectorAiJson {
  content: string;
  productIds: string[];
}

export type { Intent as InspectorIntent };
