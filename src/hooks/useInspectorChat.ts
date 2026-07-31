"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import { askInspector, type InspectorHandoffClient } from "@/lib/inspectorClient";
import { formatChatTime } from "@/lib/chatTime";
import type { AdvisorMessage } from "@/types/advisor";

export type TimedAdvisorMessage = AdvisorMessage & {
  time: string;
  handoff?: InspectorHandoffClient;
};

function withTime(
  message: AdvisorMessage & { handoff?: InspectorHandoffClient },
  time?: string
): TimedAdvisorMessage {
  return { ...message, time: time ?? formatChatTime() };
}

export function useInspectorChat(welcome: AdvisorMessage) {
  const [messages, setMessages] = useState<TimedAdvisorMessage[]>(() => [
    withTime(welcome),
  ]);
  const [draft, setDraft] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [activeHandoff, setActiveHandoff] =
    useState<InspectorHandoffClient | null>(null);
  const weakStreakRef = useRef(0);

  const lastAdvisorWithProducts = [...messages]
    .reverse()
    .find((m) => m.role === "advisor" && (m.productIds?.length ?? 0) > 0);
  const lastProductIds = lastAdvisorWithProducts?.productIds;

  const canSend = draft.trim().length > 0 && !isSending && !isTyping;

  const reset = useCallback((nextWelcome?: AdvisorMessage) => {
    setMessages([withTime(nextWelcome ?? welcome)]);
    setDraft("");
    setIsTyping(false);
    setIsSending(false);
    setActiveHandoff(null);
    weakStreakRef.current = 0;
  }, [welcome]);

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
    canSend,
    send,
    reset,
    lastProductIds,
    activeHandoff,
    setActiveHandoff,
  };
}
