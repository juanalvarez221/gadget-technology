"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { GitCompareArrows, Send, X } from "lucide-react";
import { ChatDateChip, ChatMessage, withGroupedAvatars } from "@/components/advisor/ChatMessage";
import { TypingIndicator } from "@/components/advisor/TypingIndicator";
import { InspectorChatShell } from "@/components/advisor/InspectorChatShell";
import { ProductSuggestionCard } from "@/components/advisor/ProductSuggestionCard";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { ComparisonDialog } from "@/components/compare/ComparisonDialog";
import { Button } from "@/components/ui/button";
import { chatbotWelcomeMessage } from "@/data/chatbotMock";
import { getProductBySlug } from "@/data/products";
import { formatChatTime } from "@/lib/inspectorEngine";
import { askInspector } from "@/lib/inspectorClient";
import { AGENT_NAME } from "@/lib/constants";
import { useSmartFabPosition } from "@/hooks/useSmartFabPosition";
import { useChatMessageMotion } from "@/hooks/useChatMessageMotion";
import type { AdvisorMessage } from "@/types/advisor";
import type { Product } from "@/types/product";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

type TimedMessage = AdvisorMessage & { time: string };

function withTime(message: AdvisorMessage, time?: string): TimedMessage {
  return { ...message, time: time ?? formatChatTime() };
}

function productsFromIds(ids?: string[]): Product[] {
  if (!ids?.length) return [];
  return ids
    .map((id) => getProductBySlug(id))
    .filter((p): p is NonNullable<typeof p> => !!p);
}

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<TimedMessage[]>(() => [
    withTime(chatbotWelcomeMessage, "11:38"),
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareProducts, setCompareProducts] = useState<Product[]>([]);

  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const replyTimerRef = useRef<number | null>(null);
  const closeTweenRef = useRef<gsap.core.Tween | null>(null);
  const { bottom, right, hidden } = useSmartFabPosition();
  const panelMaxHeight = `min(34rem, calc(100dvh - ${bottom + 96}px))`;

  const grouped = withGroupedAvatars(messages);
  const canSend = draft.trim().length > 0 && !isSending && !isTyping;

  const lastAdvisorWithProducts = [...messages]
    .reverse()
    .find((m) => m.role === "advisor" && (m.productIds?.length ?? 0) > 0);
  const lastProductIds = lastAdvisorWithProducts?.productIds;

  useChatMessageMotion(bodyRef, {
    resetKey: isOpen ? "open" : "closed",
    staggerAll: true,
    punchy: true,
    visibleIds: messages.map((m) => m.id),
    dependencies: [isOpen, isTyping, messages.length],
  });

  const scrollToBottom = useCallback(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel || !isOpen) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { reduceMotion } = context.conditions!;
          if (reduceMotion) {
            gsap.set(panel, { autoAlpha: 1, y: 0, scale: 1 });
            return;
          }

          const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
          tl.fromTo(
            panel,
            {
              autoAlpha: 0,
              y: 28,
              scale: 0.9,
              rotate: -1.2,
              filter: "blur(8px)",
              transformOrigin: "100% 100%",
            },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              rotate: 0,
              filter: "blur(0px)",
              duration: 0.48,
            }
          );

          const header = panel.querySelector("header");
          const footer = panel.querySelector("[data-chat-footer]");
          if (header) {
            tl.fromTo(
              header,
              { autoAlpha: 0, y: -10 },
              { autoAlpha: 1, y: 0, duration: 0.32 },
              "-=0.28"
            );
          }
          if (footer) {
            tl.fromTo(
              footer,
              { autoAlpha: 0, y: 10 },
              { autoAlpha: 1, y: 0, duration: 0.3 },
              "-=0.22"
            );
          }
        }
      );

      return () => mm.revert();
    },
    { dependencies: [isOpen] }
  );

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
      return () => window.clearTimeout(timer);
    }

    toggleRef.current?.focus();
  }, [isOpen]);

  const closePanel = () => {
    const panel = panelRef.current;
    closeTweenRef.current?.kill();
    closeTweenRef.current = null;

    if (!panel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsOpen(false);
      return;
    }

    closeTweenRef.current = gsap.to(panel, {
      autoAlpha: 0,
      y: 16,
      scale: 0.94,
      filter: "blur(4px)",
      duration: 0.22,
      ease: "power2.in",
      onComplete: () => {
        closeTweenRef.current = null;
        setIsOpen(false);
      },
    });
  };

  useEffect(() => {
    return () => {
      closeTweenRef.current?.kill();
      closeTweenRef.current = null;
    };
  }, []);

  const openCompare = (ids?: string[]) => {
    const list = productsFromIds(ids ?? lastProductIds);
    if (list.length < 2) return;
    setCompareProducts(list);
    setCompareOpen(true);
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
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

    if (replyTimerRef.current) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }

    try {
      const advice = await askInspector({
        messages: history,
        lastProductIds,
      });

      const reply = withTime({
        id: `advisor-${Date.now()}`,
        role: "advisor",
        content: advice.content,
        productIds: advice.productIds,
      });

      setMessages((prev) => [...prev, reply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        withTime({
          id: `advisor-${Date.now()}`,
          role: "advisor",
          content:
            "Tuve un problema al consultar el catálogo. Reintentá en unos segundos o pedime la categoría, el uso y un tope en COP.",
        }),
      ]);
    } finally {
      setIsTyping(false);
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className={cn(
        "pointer-events-none fixed z-40 transition-[bottom,opacity,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
        hidden && "pointer-events-none translate-y-3 opacity-0"
      )}
      style={{
        bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`,
        right: `calc(${right}px + env(safe-area-inset-right, 0px))`,
      }}
      aria-hidden={hidden}
    >
      <div
        className={cn("pointer-events-auto flex flex-col items-end gap-3", hidden && "pointer-events-none")}
        data-inspector-fab
      >
        {isOpen && (
          <section
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal="false"
            aria-labelledby={`${panelId}-title`}
            aria-describedby={`${panelId}-desc`}
            className="w-[min(100vw-1.5rem,24.5rem)] max-sm:w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.65),0_0_40px_rgba(245,196,0,0.12)]"
            style={{ height: panelMaxHeight }}
          >
            <InspectorChatShell
              vivid
              className="h-full border-0 shadow-none"
              titleId={`${panelId}-title`}
              descriptionId={`${panelId}-desc`}
              status={isTyping ? "typing" : "online"}
              statusLabel={isTyping ? "escribiendo…" : "en línea"}
              bodyRef={bodyRef}
              liveRegionLabel={`Conversación con ${AGENT_NAME}`}
              bodyClassName="min-h-0"
              headerActions={
                <button
                  type="button"
                  onClick={closePanel}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition touch-manipulation hover:bg-gt-yellow/10 hover:text-gt-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
                  aria-label="Cerrar chat"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              }
              footer={
                <form data-chat-footer className="flex items-end gap-2" onSubmit={sendMessage}>
                  <label htmlFor={`${panelId}-input`} className="sr-only">
                    Escribe tu mensaje
                  </label>
                  <input
                    ref={inputRef}
                    id={`${panelId}-input`}
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={500}
                    autoComplete="off"
                    placeholder="Ej. busco un portátil, una cámara…"
                    className="h-11 min-w-0 flex-1 rounded-full border border-gt-yellow/15 bg-[#16161A] px-4 text-sm text-foreground placeholder:text-muted shadow-[inset_0_0_0_1px_rgba(245,196,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow/70"
                  />
                  <button
                    type="submit"
                    disabled={!canSend}
                    aria-label="Enviar mensaje"
                    className={cn(
                      "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gt-yellow text-gt-bg shadow-[0_0_20px_rgba(245,196,0,0.25)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg",
                      canSend
                        ? "opacity-100 hover:bg-gt-yellow-hover active:scale-[0.96]"
                        : "cursor-not-allowed opacity-45"
                    )}
                  >
                    <Send className="h-4 w-4" aria-hidden />
                  </button>
                </form>
              }
            >
              <ChatDateChip vivid />
              {grouped.map(({ message, showAvatar }) => {
                const suggested = productsFromIds(message.productIds);
                return (
                  <div key={message.id} className="space-y-2">
                    <ChatMessage
                      message={message}
                      showAvatar={showAvatar}
                      time={message.time}
                      status="read"
                      vivid
                    />
                    {message.role === "advisor" && suggested.length > 0 && (
                      <div
                        data-chat-message
                        data-message-id={`${message.id}-products`}
                        data-role="advisor"
                        className="space-y-2 pl-10"
                      >
                        {suggested.length >= 2 && (
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-10"
                              onClick={() => openCompare(message.productIds)}
                            >
                              <GitCompareArrows className="h-3.5 w-3.5" />
                              Comparar
                            </Button>
                          </div>
                        )}
                        <div className="grid gap-2">
                          {suggested.map((product) => (
                            <ProductSuggestionCard key={product.slug} product={product} compact />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {isTyping && <TypingIndicator />}
            </InspectorChatShell>
          </section>
        )}

        <button
          ref={toggleRef}
          type="button"
          onClick={() => (isOpen ? closePanel() : setIsOpen(true))}
          aria-expanded={isOpen}
          aria-controls={panelId}
          tabIndex={hidden ? -1 : 0}
          aria-label={isOpen ? "Cerrar asesoría del Inspector" : "Abrir asesoría del Inspector"}
          className={cn(
            "group relative inline-flex h-[4.25rem] w-[4.25rem] cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg active:scale-[0.96] transition-transform duration-200",
            !isOpen && "inspector-fab-breathe"
          )}
        >
          {!isOpen && (
            <>
              <span
                className="inspector-fab-ripple pointer-events-none absolute inset-0 rounded-full border border-gt-yellow/50"
                aria-hidden
              />
              <span
                className="inspector-fab-ripple inspector-fab-ripple-delay pointer-events-none absolute inset-0 rounded-full border border-gt-yellow/35"
                aria-hidden
              />
              <span
                className="inspector-fab-orbit pointer-events-none absolute -inset-1 rounded-full opacity-80"
                style={{
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, rgba(245,196,0,0.85) 70deg, transparent 140deg)",
                  WebkitMask:
                    "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
                  mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
                }}
                aria-hidden
              />
            </>
          )}

          <span
            className={cn(
              "relative z-10 overflow-hidden rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-2 transition-[box-shadow,ring-color] duration-300",
              isOpen
                ? "ring-gt-yellow/60 shadow-[0_0_28px_rgba(245,196,0,0.35)]"
                : "ring-gt-yellow/30 group-hover:ring-gt-yellow/50"
            )}
          >
            <InspectorAvatar size="lg" showRing={false} className="border-2 border-gt-bg/80" />
          </span>
          <span className="sr-only">{AGENT_NAME}</span>
        </button>
      </div>

      <ComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        products={compareProducts}
        scenarioLabel="Consulta con el Inspector"
      />
    </div>
  );
}
