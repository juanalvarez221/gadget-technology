import type { InspectorReply } from "@/lib/inspectorEngine";

export interface AskInspectorInput {
  messages: Array<{ role: "user" | "advisor"; content: string }>;
  lastProductIds?: string[];
}

export interface AskInspectorResult extends InspectorReply {
  source?: "openai" | "fallback";
  warning?: string;
}

/** Cliente del chat del Inspector → `/api/inspector/chat`. */
export async function askInspector(
  input: AskInspectorInput
): Promise<AskInspectorResult> {
  const res = await fetch("/api/inspector/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: input.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      lastProductIds: input.lastProductIds,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      typeof err === "object" && err && "error" in err && typeof err.error === "string"
        ? err.error
        : `Error del Inspector (${res.status})`
    );
  }

  const data = (await res.json()) as AskInspectorResult;
  if (!data.content || typeof data.content !== "string") {
    throw new Error("Respuesta vacía del Inspector");
  }

  return data;
}
