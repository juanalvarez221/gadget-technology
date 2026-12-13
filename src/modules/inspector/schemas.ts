import type { Intent } from "@/lib/inspectorEngine";
import type { HandoffReason } from "@/modules/inspector/handoffPolicy";

export type InspectorChatRole = "user" | "advisor";

export interface InspectorChatTurn {
  role: InspectorChatRole;
  content: string;
}

export interface InspectorOrchestratorRequest {
  messages: InspectorChatTurn[];
  lastProductIds?: string[];
  /** Consecutive weak turns already seen this session (from cookie/state). */
  weakTurnStreak?: number;
}

export type InspectorSource =
  | "deterministic"
  | "groq"
  | "openai"
  | "gemini"
  | "fallback";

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

export interface InspectorHandoffPayload {
  channel: "whatsapp";
  reason: HandoffReason;
  label: string;
  url: string;
}

export interface InspectorOrchestratorResult {
  content: string;
  productIds?: string[];
  source: InspectorSource;
  intent: Intent;
  warning?: string;
  usage?: InspectorUsageLog;
  handoff?: Omit<InspectorHandoffPayload, "url">;
  /** Updated weak-turn streak for the caller to persist. */
  weakTurnStreak?: number;
  confidence?: number;
}

export interface InspectorAiJson {
  content: string;
  productIds: string[];
  escalate?: boolean;
  confidence?: number;
  handoffReason?: string;
}

export type { Intent as InspectorIntent };
