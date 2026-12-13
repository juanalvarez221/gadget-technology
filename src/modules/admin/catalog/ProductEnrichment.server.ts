import "server-only";
import { z } from "zod";
import { checkAiCostGuard, recordAiSpend } from "@/lib/ai/costGuard.server";
import {
  resolveLlmProviderOrder,
  type LlmProviderId,
} from "@/lib/ai/llmProviders.server";
import { estimateTokenCostUsd } from "@/config/ai-pricing";
import { getServerEnv } from "@/lib/env.server";
import { fetchBraveWebSearch } from "@/lib/search/braveWebSearch.server";
import { parseBraveWebHits } from "@/lib/search/braveWebHits";
import {
  PRODUCT_CERTAINTY,
  PRODUCT_USAGE_PROFILES,
} from "@/modules/admin/catalog/catalogSchemas";

const EnrichmentSchema = z.object({
  brand: z.string().trim().min(1).max(120).optional(),
  usageProfile: z.enum(PRODUCT_USAGE_PROFILES),
  certainty: z.enum(PRODUCT_CERTAINTY),
  certaintyProfile: z.string().trim().max(2000),
  verdict: z.string().trim().min(20).max(2000),
  specsHighlight: z.array(z.string().trim().min(1).max(120)).min(3).max(10),
  forWho: z.array(z.string().trim().min(1).max(120)).min(1).max(6),
  notForWho: z.array(z.string().trim().min(1).max(120)).min(1).max(6),
  imageUrl: z.string().url().optional().or(z.literal("")),
  enrichmentConfidence: z.enum(["high", "medium", "low"]),
  notesForAdmin: z.string().trim().max(500).optional(),
});

export type ProductEnrichmentDraft = z.infer<typeof EnrichmentSchema>;

export type EnrichProductResult =
  | { ok: true; draft: ProductEnrichmentDraft; grounded: boolean }
  | { ok: false; message: string };

async function braveSearchSnippets(query: string): Promise<string[]> {
  const data = await fetchBraveWebSearch(query, { count: 5, timeoutMs: 8_000 });
  if (!data) return [];
  return parseBraveWebHits(data).map((hit) =>
    [hit.title, hit.snippet, hit.url].filter(Boolean).join(". ").slice(0, 400)
  );
}

async function completeJsonWithOpenAiCompatible(opts: {
  label: string;
  url: string;
  apiKey: string;
  model: string;
  maxTokens: number;
  timeoutMs: number;
  system: string;
  user: string;
}): Promise<{ raw: string; model: string; promptTokens: number; completionTokens: number }> {
  const res = await fetch(opts.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(opts.timeoutMs),
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.3,
      max_tokens: opts.maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.user },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${opts.label} ${res.status}: ${errText.slice(0, 160)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) throw new Error(`${opts.label} sin contenido.`);
  return {
    raw,
    model: opts.model,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
  };
}

async function completeJsonWithOpenAI(
  system: string,
  user: string
): Promise<{ raw: string; model: string; promptTokens: number; completionTokens: number }> {
  const env = getServerEnv();
  if (!env.openaiApiKey) throw new Error("OPENAI_API_KEY no configurada");
  return completeJsonWithOpenAiCompatible({
    label: "OpenAI",
    url: "https://api.openai.com/v1/chat/completions",
    apiKey: env.openaiApiKey,
    model: env.openaiModel,
    maxTokens: Math.max(env.openaiMaxTokens, 1200),
    timeoutMs: env.openaiTimeoutMs,
    system,
    user,
  });
}

async function completeJsonWithGroq(
  system: string,
  user: string
): Promise<{ raw: string; model: string; promptTokens: number; completionTokens: number }> {
  const env = getServerEnv();
  if (!env.groqApiKey) throw new Error("GROQ_API_KEY no configurada");
  return completeJsonWithOpenAiCompatible({
    label: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey: env.groqApiKey,
    model: env.groqModel,
    maxTokens: Math.max(env.groqMaxTokens, 1200),
    timeoutMs: env.groqTimeoutMs,
    system,
    user,
  });
}

async function completeJsonWithGemini(
  system: string,
  user: string
): Promise<{ raw: string; model: string; promptTokens: number; completionTokens: number }> {
  const env = getServerEnv();
  if (!env.geminiApiKey) throw new Error("GEMINI_API_KEY no configurada");
  const model = env.geminiModel;
  const maxTokens = Math.max(env.geminiMaxTokens, 1200);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.geminiApiKey,
    },
    signal: AbortSignal.timeout(env.geminiTimeoutMs),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini ${res.status}: ${errText.slice(0, 160)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };
  const raw = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!raw) throw new Error("Gemini sin contenido.");
  return {
    raw,
    model,
    promptTokens: data.usageMetadata?.promptTokenCount ?? 0,
    completionTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

async function completeJson(
  system: string,
  user: string
): Promise<{
  raw: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  provider: LlmProviderId;
}> {
  const order = resolveLlmProviderOrder();
  if (order.length === 0) {
    throw new Error("Falta GROQ_API_KEY, GEMINI_API_KEY u OPENAI_API_KEY.");
  }
  let lastError: unknown;
  for (const provider of order) {
    try {
      const result =
        provider === "gemini"
          ? await completeJsonWithGemini(system, user)
          : provider === "groq"
            ? await completeJsonWithGroq(system, user)
            : await completeJsonWithOpenAI(system, user);
      return { ...result, provider };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Todos los proveedores LLM fallaron.");
}

/**
 * Optional Brave Search grounding when BRAVE_SEARCH_API_KEY is set.
 */
export async function enrichProductDraft(input: {
  name: string;
  brand?: string;
  category?: string;
  condition: "new" | "refurbished";
}): Promise<EnrichProductResult> {
  const env = getServerEnv();
  if (env.aiEnabled === "off") {
    return { ok: false, message: "IA deshabilitada (AI_ENABLED=off)." };
  }
  if (resolveLlmProviderOrder().length === 0) {
    return {
      ok: false,
      message: "Falta GROQ_API_KEY, GEMINI_API_KEY u OPENAI_API_KEY.",
    };
  }

  const guard = await checkAiCostGuard();
  if (!guard.allowed) {
    return {
      ok: false,
      message:
        guard.reason === "budget_exceeded"
          ? "Presupuesto diario de IA agotado."
          : "Circuito de IA abierto. Probá en un momento.",
    };
  }

  const snippets = await braveSearchSnippets(
    `${input.brand ?? ""} ${input.name} especificaciones`.trim()
  );
  const grounded = snippets.length > 0;

  const system = `Sos el copywriter técnico senior de Gadget Technology (Colombia).
Escribí en español latinoamericano claro, corto y objetivo.
Reglas:
- Veredicto CORTO (2-4 oraciones): honestidad técnica; para qué sirve y para qué no.
- specsHighlight: chips "Etiqueta: valor" (RAM, CPU, pantalla, almacenamiento, etc.).
- Si no estás seguro de un número, NO lo inventes: omitilo o usá certeza baja y notesForAdmin.
- condition refurbished: tono transparente (reacondicionado, muy buen estado); nunca fingir que es nuevo.
- No inventes garantía distinta a "según ficha/políticas".
- Sin emojis, sin marketing vacío, sin relleno.
- Respondé SOLO JSON válido con las claves del esquema.`;

  const user = JSON.stringify({
    name: input.name,
    brand: input.brand ?? null,
    category: input.category ?? null,
    condition: input.condition,
    webSnippets: snippets,
    schema: {
      brand: "string opcional",
      usageProfile: PRODUCT_USAGE_PROFILES,
      certainty: PRODUCT_CERTAINTY,
      certaintyProfile: "string",
      verdict: "string",
      specsHighlight: ["RAM: 16 GB", "..."],
      forWho: ["..."],
      notForWho: ["..."],
      imageUrl: grounded
        ? "URL https de imagen packshot si aparece en snippets; si no, vacía"
        : "vacía",
      enrichmentConfidence: ["high", "medium", "low"],
      notesForAdmin: "qué confirmar manualmente",
    },
  });

  try {
    const { raw, model, promptTokens, completionTokens } = await completeJson(
      system,
      user
    );
    await recordAiSpend(
      estimateTokenCostUsd(model, promptTokens, completionTokens)
    );

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return { ok: false, message: "La IA no devolvió JSON válido." };
    }

    const parsed = EnrichmentSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Borrador IA inválido.",
      };
    }

    const draft = { ...parsed.data };
    if (input.condition === "refurbished") {
      draft.imageUrl = "";
    }

    return { ok: true, draft, grounded };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Enrich falló.",
    };
  }
}
