import "server-only";
import {
  assertSameOriginRequest,
  redactForLogs,
} from "@/lib/security/requestGuard.server";

/**
 * Inspector-specific AI flags. Origin/body guards live in requestGuard.
 */

export type AiFeatureMode = "auto" | "on" | "off";

export function getAiFeatureMode(): AiFeatureMode {
  const raw = (process.env.AI_ENABLED ?? "auto").trim().toLowerCase();
  if (raw === "on" || raw === "1" || raw === "true" || raw === "yes") return "on";
  if (raw === "off" || raw === "0" || raw === "false" || raw === "no") return "off";
  return "auto";
}

/** Whether a cloud LLM path may run (deterministic engine always can). */
export function isInspectorLlmEnabled(): boolean {
  const mode = getAiFeatureMode();
  if (mode === "off") return false;
  return Boolean(
    process.env.GROQ_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim()
  );
}

/** @deprecated Prefer assertSameOriginRequest. kept for call-site stability. */
export function assertInspectorRequestOrigin(request: Request) {
  return assertSameOriginRequest(request);
}

export { redactForLogs };
