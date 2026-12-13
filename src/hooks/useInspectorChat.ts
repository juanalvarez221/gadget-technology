"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  askInspector,
  fetchInspectorChatHistory,
  type InspectorHandoffClient,
} from "@/lib/inspectorClient";
import { formatChatTime } from "@/lib/chatTime";
import type { AdvisorMessage } from "@/types/advisor";

export type TimedAdvisorMessage = AdvisorMessage & {
  time: string;
  handoff?: InspectorHandoffClient;
};

const DRAFT_STORAGE_KEY = "gt_inspector_draft";

function withTime(
  message: AdvisorMessage & { handoff?: InspectorHandoffClient },
  time?: string
): TimedAdvisorMessage {
  return { ...message, time: time ?? formatChatTime() };
}

function formatRestoredTime(iso: string | undefined): string {
  if (!iso) return formatChatTime();
  try {
    return formatChatTime(new Date(iso));
  } catch {
    return formatChatTime();
  }
}

function readSessionDraft(): string {
  try {
    return sessionStorage.getItem(DRAFT_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

function writeSessionDraft(value: string) {
  try {
    const trimmed = value.trim();
    if (trimmed) sessionStorage.setItem(DRAFT_STORAGE_KEY, trimmed.slice(0, 2000));
    else sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // sessionStorage puede fallar en modo privado / iframe
  }
}

function clearSessionDraft() {
  try {
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function useInspectorChat(welcome: AdvisorMessage) {
  const [messages, setMessages] = useState<TimedAdvisorMessage[]>(() => [
    withTime(welcome),
  ]);
  const [draft, setDraft] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isHydrating, setIsHydrating] = useState(true);
  const [activeHandoff, setActiveHandoff] =
    useState<InspectorHandoffClient | null>(null);
  const weakStreakRef = useRef(0);
  const hydratedRef = useRef(false);
  const draftRef = useRef(draft);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const lastAdvisorWithProducts = [...messages]
    .reverse()
    .find((m) => m.role === "advisor" && (m.productIds?.length ?? 0) > 0);
  const lastProductIds = lastAdvisorWithProducts?.productIds;

  const canSend = draft.trim().length > 0 && !isSending && !isTyping;

  // Restaura hilo + borrador tras cerrar pestaña / refresh (cookie + Postgres).
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    let cancelled = false;

    (async () => {
      try {
        const history = await fetchInspectorChatHistory();
        if (cancelled) return;

        if (history.expired) {
          clearSessionDraft();
          setDraft("");
          setMessages([withTime(welcome)]);
          setActiveHandoff(null);
          weakStreakRef.current = 0;
          return;
        }

        const savedDraft = readSessionDraft();
        if (savedDraft) setDraft(savedDraft);

        if (!history.restored || history.messages.length === 0) {
          return;
        }

        const restored = history.messages.map((m) =>
          withTime(
            {
              id: m.id,
              role: m.role,
              content: m.content,
              productIds: m.productIds,
            },
            formatRestoredTime(m.createdAt)
          )
        );

        // Welcome + conversación guardada (si el welcome no está ya en DB).
        setMessages([withTime(welcome), ...restored]);
      } catch {
        // Sin historial: quedamos en welcome local.
      } finally {
        if (!cancelled) setIsHydrating(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [welcome]);

  // Al cerrar pestaña / ocultar: guardar borrador local (el hilo ya está en Postgres por turno).
  useEffect(() => {
    const persistDraft = () => writeSessionDraft(draftRef.current);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") persistDraft();
    };

    window.addEventListener("pagehide", persistDraft);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", persistDraft);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const reset = useCallback(
    (nextWelcome?: AdvisorMessage) => {
      setMessages([withTime(nextWelcome ?? welcome)]);
      setDraft("");
      clearSessionDraft();
      setIsTyping(false);
      setIsSending(false);
      setActiveHandoff(null);
      weakStreakRef.current = 0;
    },
    [welcome]
  );

  const send = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      const text = draft.trim();
      if (!text || isSending || isTyping) return;

      const userMessage = withTime({
        id: `user-${Date.now()}`,
        role: "user",
        content: text,
      });

      setDraft("");
      clearSessionDraft();
      setIsSending(true);
      setIsTyping(true);
      setMessages((prev) => [...prev, userMessage]);

      const history = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      try {
        const advice = await askInspector({
          messages: history,
          lastProductIds,
          weakTurnStreak: weakStreakRef.current,
        });

        if (typeof advice.weakTurnStreak === "number") {
          weakStreakRef.current = advice.weakTurnStreak;
        }

        const reply = withTime({
          id: `advisor-${Date.now()}`,
          role: "advisor",
          content: advice.content,
          productIds: advice.productIds,
          handoff: advice.handoff,
        });

        setMessages((prev) => [...prev, reply]);
        if (advice.handoff) setActiveHandoff(advice.handoff);
      } catch {
        setMessages((prev) => [
          ...prev,
          withTime({
            id: `advisor-${Date.now()}`,
            role: "advisor",
            content:
              "Tuve un problema al consultar el catálogo. Reintentá en unos segundos o pedime la categoría, el uso y un tope en COP. Si urgís, pedime WhatsApp.",
          }),
        ]);
      } finally {
        setIsTyping(false);
        setIsSending(false);
      }
    },
    [draft, isSending, isTyping, lastProductIds, messages]
  );

  return {
    messages,
    draft,
    setDraft,
    isTyping,
    isSending,
    isHydrating,
    canSend,
    send,
    reset,
    lastProductIds,
    activeHandoff,
    setActiveHandoff,
  };
}
