"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, GitCompareArrows } from "lucide-react";
import { ChatDateChip, ChatMessage, withGroupedAvatars } from "@/components/advisor/ChatMessage";
import { TypingIndicator } from "@/components/advisor/TypingIndicator";
import { InspectorChatShell } from "@/components/advisor/InspectorChatShell";
import { ProductSuggestionCard } from "@/components/advisor/ProductSuggestionCard";
import { ComparisonDialog } from "@/components/compare/ComparisonDialog";
import { Button } from "@/components/ui/button";
import { getCapabilityDemo, type CapabilityId } from "@/data/capabilityDemos";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { useChatMessageMotion } from "@/hooks/useChatMessageMotion";
import type { AdvisorMessage } from "@/types/advisor";
import { cn } from "@/lib/cn";

const USER_DELAY_MS = 600;
const TYPING_MS = 1400;
const AFTER_MSG_MS = 400;

interface CapabilityChatDemoProps {
  capability: CapabilityId;
  embedded?: boolean;
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CapabilityChatDemo({ capability, embedded = false }: CapabilityChatDemoProps) {
  const demo = getCapabilityDemo(capability);
  const products = useCatalogProducts();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [compareOpen, setCompareOpen] = useState(false);
  const runIdRef = useRef(0);

  useChatMessageMotion(bodyRef, {
    resetKey: capability,
    visibleIds,
    dependencies: [isTyping],
  });

  const scrollToBottom = useCallback(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  const runSequence = useCallback(async (messages: AdvisorMessage[], runId: number) => {
    if (prefersReducedMotion()) {
      setVisibleIds(messages.map((m) => m.id));
      setIsTyping(false);
      setIsPlaying(false);
      return;
    }

    setVisibleIds([]);
    setIsTyping(false);
    setIsPlaying(true);

    for (let i = 0; i < messages.length; i++) {
      if (runIdRef.current !== runId) return;

      const msg = messages[i];

      if (msg.role === "user") {
        await new Promise((r) => setTimeout(r, i === 0 ? 300 : USER_DELAY_MS));
        if (runIdRef.current !== runId) return;
        setVisibleIds((prev) => [...prev, msg.id]);
        await new Promise((r) => setTimeout(r, AFTER_MSG_MS));
      } else {
        setIsTyping(true);
        await new Promise((r) => setTimeout(r, TYPING_MS));
        if (runIdRef.current !== runId) return;
        setIsTyping(false);
        setVisibleIds((prev) => [...prev, msg.id]);
        await new Promise((r) => setTimeout(r, AFTER_MSG_MS));
      }
    }

    if (runIdRef.current === runId) setIsPlaying(false);
  }, []);

  useEffect(() => {
    const runId = ++runIdRef.current;
    void runSequence(demo.messages, runId);
    return () => {
      runIdRef.current = runId + 1;
    };
  }, [capability, demo.messages, runSequence]);

  useEffect(() => {
    scrollToBottom();
  }, [visibleIds, isTyping, scrollToBottom]);

  const visibleMessages = demo.messages.filter((m) => visibleIds.includes(m.id));
  const grouped = withGroupedAvatars(visibleMessages);
  const lastVisible = visibleMessages[visibleMessages.length - 1];
  const suggestedProducts =
    lastVisible?.productIds
      ?.map((slug) => products.find((p) => p.slug === slug))
      .filter((p): p is NonNullable<typeof p> => !!p) ?? [];

  const showProducts =
    suggestedProducts.length > 0 &&
    lastVisible &&
    visibleIds.includes(lastVisible.id) &&
    !isTyping;

  const baseHour = 11;
  const baseMin = 40;

  return (
    <div className={cn(embedded && "flex h-full min-h-0 flex-1 flex-col")}>
      <InspectorChatShell
        vivid
        className={cn(
          embedded
            ? "h-full min-h-0 flex-1 rounded-none border-0 md:rounded-xl md:border md:border-gt-border-accent"
            : "border border-gt-border-accent"
        )}
        status={isPlaying ? "typing" : "online"}
        statusLabel={isPlaying ? "escribiendo…" : "en línea"}
        bodyRef={bodyRef}
        bodyClassName={cn(
          embedded
            ? "min-h-0 flex-1"
            : "min-h-[200px] max-h-[min(300px,34dvh)] sm:min-h-[220px]"
        )}
        footer={
          <form className="flex items-center gap-2" onSubmit={(e) => e.preventDefault()}>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value=""
              placeholder="Escribe un mensaje…"
              className="h-11 min-w-0 flex-1 rounded-full border border-gt-yellow/15 bg-[#16161A] px-4 text-sm text-foreground placeholder:text-muted"
              aria-hidden
            />
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gt-yellow text-gt-bg shadow-[0_0_16px_rgba(255,120,0,0.25)]"
              aria-hidden
            >
              <Send className="h-4 w-4" />
            </span>
          </form>
        }
      >
        {grouped.length > 0 && <ChatDateChip vivid />}
        {grouped.map(({ message, showAvatar }, index) => {
          const mins = baseMin + index;
          const time = `${baseHour}:${String(mins).padStart(2, "0")}`;
          return (
            <ChatMessage
              key={message.id}
              message={message}
              showAvatar={showAvatar}
              time={time}
              status="read"
              vivid
            />
          );
        })}

        {isTyping && <TypingIndicator />}

        {showProducts && (
          <div
            data-chat-message
            data-message-id={`products-${lastVisible?.id}`}
            data-role="advisor"
            className="space-y-2 pt-1"
          >
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="type-kicker text-gt-text-secondary">
                Del catálogo
              </p>
              {suggestedProducts.length >= 2 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() => setCompareOpen(true)}
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  Comparar
                </Button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {suggestedProducts.map((p, index) => (
                <ProductSuggestionCard
                  key={p.slug}
                  product={p}
                  featured={index === 0}
                  alternative={suggestedProducts.length > 1 && index > 0}
                />
              ))}
            </div>
          </div>
        )}
      </InspectorChatShell>

      <ComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        products={suggestedProducts}
        context={demo.context}
        scenarioLabel={demo.situation}
      />
    </div>
  );
}
