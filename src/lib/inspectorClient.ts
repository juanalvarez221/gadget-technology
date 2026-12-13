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
  source?: "deterministic" | "groq" | "openai" | "gemini" | "fallback";
  warning?: string;
  handoff?: InspectorHandoffClient;
  weakTurnStreak?: number;
  /** Present on soft failures (402/429) that still include a local reply */
  error?: string;
}

export interface RestoredChatMessage {
  id: string;
  role: "user" | "advisor";
  content: string;
  productIds?: string[];
  createdAt?: string;
}

export interface InspectorChatHistoryResult {
  restored: boolean;
  expired: boolean;
  messages: RestoredChatMessage[];
  retentionDays: number;
  idleHours: number;
}

/** Restaura el hilo guardado (cookie HttpOnly + Postgres) tras cerrar la pestaña. */
export async function fetchInspectorChatHistory(): Promise<InspectorChatHistoryResult> {
  const empty: InspectorChatHistoryResult = {
    restored: false,
    expired: false,
    messages: [],
    retentionDays: 14,
    idleHours: 6,
  };

  const res = await fetch("/api/inspector/chat", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });

  if (!res.ok) return empty;

  const data = (await res.json().catch(() => null)) as
    | Partial<InspectorChatHistoryResult>
    | null;

  if (!data || !Array.isArray(data.messages)) return empty;

  const messages = data.messages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "advisor") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .map((m, index) => ({
      id: typeof m.id === "string" ? m.id : `restored-${index}`,
      role: m.role as "user" | "advisor",
      content: m.content.trim(),
      productIds: Array.isArray(m.productIds)
        ? m.productIds.filter((s): s is string => typeof s === "string").slice(0, 8)
        : undefined,
      createdAt: typeof m.createdAt === "string" ? m.createdAt : undefined,
    }));

  return {
    restored: Boolean(data.restored) && messages.length > 0,
    expired: Boolean(data.expired),
    messages,
    retentionDays:
      typeof data.retentionDays === "number" && data.retentionDays > 0
        ? data.retentionDays
        : 14,
    idleHours:
      typeof data.idleHours === "number" && data.idleHours >= 0
        ? data.idleHours
        : 6,
  };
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
