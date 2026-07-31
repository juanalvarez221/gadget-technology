export interface AskInspectorInput {
  messages: Array<{ role: "user" | "advisor"; content: string }>;
  lastProductIds?: string[];
  weakTurnStreak?: number;
}

export interface InspectorHandoffClient {
  channel: "whatsapp";
  reason: string;
  label: string;
  url: string;
}

export interface AskInspectorResult {
  content: string;
  productIds?: string[];
  source?: "deterministic" | "openai" | "fallback";
  warning?: string;
  handoff?: InspectorHandoffClient;
  weakTurnStreak?: number;
  /** Present on soft failures (402/429) that still include a local reply */
  error?: string;
}

/** Cliente del chat del Inspector → `/api/inspector/chat`. */
export async function askInspector(
  input: AskInspectorInput
): Promise<AskInspectorResult> {
  const res = await fetch("/api/inspector/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({
      messages: input.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      lastProductIds: input.lastProductIds,
      weakTurnStreak: input.weakTurnStreak ?? 0,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as AskInspectorResult & {
    error?: string;
  };

  // Soft budget/circuit responses still carry a usable local reply.
  if (!res.ok) {
    if (typeof data.content === "string" && data.content.trim()) {
      return {
        content: data.content,
        productIds: data.productIds,
        source: data.source,
        warning: data.warning,
        handoff: data.handoff,
        weakTurnStreak: data.weakTurnStreak,
        error:
          typeof data.error === "string"
            ? data.error
            : `Error del Inspector (${res.status})`,
      };
    }
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Error del Inspector (${res.status})`
    );
  }

  if (!data.content || typeof data.content !== "string") {
    throw new Error("Respuesta vacía del Inspector");
  }

  return data;
}
