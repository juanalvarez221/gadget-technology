"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { GitCompareArrows, MessageCircle, Send, X } from "lucide-react";
import { ChatDateChip, ChatMessage, withGroupedAvatars } from "@/components/advisor/ChatMessage";
import { TypingIndicator } from "@/components/advisor/TypingIndicator";
import { InspectorChatShell } from "@/components/advisor/InspectorChatShell";
import { ProductSuggestionCard } from "@/components/advisor/ProductSuggestionCard";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { ComparisonDialog } from "@/components/compare/ComparisonDialog";
import { Button } from "@/components/ui/button";
import { chatbotWelcomeMessage } from "@/data/chatbotMock";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { useInspectorChat } from "@/hooks/useInspectorChat";
import {
  useChatSessionViewport,
  useLockBodyScroll,
} from "@/hooks/useChatSessionViewport";
import { AGENT_NAME } from "@/lib/constants";
import { useSmartFabPosition } from "@/hooks/useSmartFabPosition";
import { useChatMessageMotion } from "@/hooks/useChatMessageMotion";
import type { Product } from "@/types/product";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

function productsFromIds(catalog: Product[], ids?: string[]): Product[] {
  if (!ids?.length) return [];
  return ids
    .map((id) => catalog.find((p) => p.slug === id))
    .filter((p): p is NonNullable<typeof p> => !!p);
}

/**
 * Inspector chat widget.
 * Compact viewports: edge-to-edge session (full visual viewport).
 * md+: docked card beside the FAB.
 */
export function ChatbotWidget() {
  const catalog = useCatalogProducts();
  const [isOpen, setIsOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareProducts, setCompareProducts] = useState<Product[]>([]);

  const {
    messages,
    draft,
    setDraft,
    isTyping,
    isSending,
    canSend,
    send,
    lastProductIds,
    activeHandoff,
  } = useInspectorChat(chatbotWelcomeMessage);

  const { isFullscreenSession, viewportHeight } = useChatSessionViewport();
  useLockBodyScroll(isOpen && isFullscreenSession);

  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeTweenRef = useRef<gsap.core.Tween | null>(null);
  const { bottom, right, hidden } = useSmartFabPosition();

  const cardHeight = Math.min(
    34 * 16,
    Math.max(320, viewportHeight - Math.max(bottom, 24) - 100)
  );

  const grouped = withGroupedAvatars(messages);
  const hideFabChrome = hidden || (isOpen && isFullscreenSession);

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
  }, [messages, isTyping, activeHandoff, scrollToBottom]);

  useGSAP(
    () => {
      const panel = panelRef.current;
      if (!panel || !isOpen) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          compact: "(max-width: 767px)",
          wide: "(min-width: 768px)",
        },
        (context) => {
          const { reduceMotion, compact } = context.conditions!;
          if (reduceMotion) {
            gsap.set(panel, { autoAlpha: 1, y: 0, scale: 1, clearProps: "filter" });
            return;
          }
          if (compact) {
            gsap.fromTo(
              panel,
              { autoAlpha: 0, y: 20 },
              { autoAlpha: 1, y: 0, duration: 0.34, ease: "power3.out" }
            );
            return;
          }
          gsap.fromTo(
            panel,
            {
              autoAlpha: 0,
              y: 28,
              scale: 0.92,
              filter: "blur(6px)",
              transformOrigin: "100% 100%",
            },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              filter: "blur(0px)",
              duration: 0.45,
              ease: "power3.out",
            }
          );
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
      y: 14,
      duration: 0.2,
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
    const list = productsFromIds(catalog, ids ?? lastProductIds);
    if (list.length < 2) return;
    setCompareProducts(list);
    setCompareOpen(true);
  };

  return (
    <>
      {/* Session layer. full-bleed under md, docked card from md up */}
      {isOpen && (
        <div
          className={cn(
            "pointer-events-auto fixed z-[60]",
            "left-0 right-0 top-0 md:inset-auto",
            "md:bottom-[calc(var(--fab-bottom,2rem)+5.5rem)] md:right-[var(--fab-right,1.25rem)]"
          )}
          style={
            {
              "--fab-bottom": `${bottom}px`,
              "--fab-right": `${right}px`,
              ...(isFullscreenSession
                ? { height: viewportHeight, bottom: "auto" }
                : {}),
            } as CSSProperties
          }
          data-inspector-session={isFullscreenSession ? "fullscreen" : "card"}
        >
          <section
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal={isFullscreenSession}
            aria-labelledby={`${panelId}-title`}
            aria-describedby={`${panelId}-desc`}
            className={cn(
              "flex flex-col overflow-hidden bg-gt-bg",
              "h-full w-full",
              "md:h-[var(--chat-card-h)] md:w-[min(100vw-1.5rem,26rem)]",
              "md:rounded-2xl md:shadow-[0_28px_90px_rgba(0,0,0,0.65),0_0_40px_rgba(255,120,0,0.12)]"
            )}
            style={
              {
                "--chat-card-h": `${cardHeight}px`,
              } as CSSProperties
            }
          >
            <InspectorChatShell
              vivid
              sessionLayout={isFullscreenSession ? "fullscreen" : "card"}
              className="h-full border-0 shadow-none md:rounded-2xl"
              titleId={`${panelId}-title`}
              descriptionId={`${panelId}-desc`}
              status={isTyping ? "typing" : "online"}
              statusLabel={isTyping ? "escribiendo…" : "en línea"}
              bodyRef={bodyRef}
              liveRegionLabel={`Conversación con ${AGENT_NAME}`}
              bodyClassName="min-h-0 flex-1"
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
                <div className="space-y-2.5" data-chat-footer>
                  {activeHandoff && (
                    <a
                      href={activeHandoff.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(37,211,102,0.25)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden />
                      {activeHandoff.reason === "refurbished_paused"
                        ? "Consultar 2da por WhatsApp"
                        : "Continuar por WhatsApp"}
                    </a>
                  )}
                  <form className="flex items-end gap-2" onSubmit={send}>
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
                      enterKeyHint="send"
                      placeholder="Ej. busco un portátil, una cámara…"
                      disabled={isSending}
                      className="h-11 min-w-0 flex-1 rounded-full border border-gt-yellow/15 bg-[#16161A] px-4 text-sm text-foreground placeholder:text-muted shadow-[inset_0_0_0_1px_rgba(255,120,0,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow/70 disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={!canSend}
                      aria-label="Enviar mensaje"
                      className={cn(
                        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gt-yellow text-gt-bg shadow-[0_0_20px_rgba(255,120,0,0.25)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg",
                        canSend
                          ? "opacity-100 hover:bg-gt-yellow-hover active:scale-[0.96]"
                          : "cursor-not-allowed opacity-45"
                      )}
                    >
                      <Send className="h-4 w-4" aria-hidden />
                    </button>
                  </form>
                </div>
              }
            >
              <ChatDateChip vivid />
              {grouped.map(({ message, showAvatar }) => {
                const suggested = productsFromIds(catalog, message.productIds);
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
                          {suggested.map((product, index) => (
                            <ProductSuggestionCard
                              key={product.slug}
                              product={product}
                              featured={index === 0}
                              alternative={
                                suggested.length > 1 && index > 0
                              }
                            />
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
        </div>
      )}

      {/* FAB. hidden while a phone session owns the screen */}
      <div
        className={cn(
          "pointer-events-none fixed z-40 transition-[bottom,opacity,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
          hideFabChrome && "pointer-events-none translate-y-3 opacity-0"
        )}
        style={{
          bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`,
          right: `calc(${right}px + env(safe-area-inset-right, 0px))`,
        }}
        aria-hidden={hideFabChrome}
      >
        <div
          className={cn(
            "pointer-events-auto",
            hideFabChrome && "pointer-events-none"
          )}
          data-inspector-fab
        >
          <button
              ref={toggleRef}
              type="button"
              onClick={() => (isOpen ? closePanel() : setIsOpen(true))}
              aria-expanded={isOpen}
              aria-controls={panelId}
              tabIndex={hideFabChrome ? -1 : 0}
              aria-label={
                isOpen
                  ? "Cerrar asesoría del Inspector"
                  : "Abrir asesoría del Inspector"
              }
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
                      "conic-gradient(from 0deg, transparent 0deg, rgba(255,120,0,0.85) 70deg, transparent 140deg)",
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
                  ? "ring-gt-yellow/60 shadow-[0_0_28px_rgba(255,120,0,0.35)]"
                  : "ring-gt-yellow/30 group-hover:ring-gt-yellow/50"
              )}
            >
              <InspectorAvatar
                size="lg"
                showRing={false}
                className="border-2 border-gt-bg/80"
              />
            </span>
            <span className="sr-only">{AGENT_NAME}</span>
          </button>
        </div>
      </div>

      <ComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        products={compareProducts}
        scenarioLabel="Consulta con el Inspector"
      />
    </>
  );
}
