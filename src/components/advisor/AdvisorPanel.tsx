"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  MessageCircle,
  GitCompareArrows,
  Target,
  Wallet,
  Flag,
  Send,
} from "lucide-react";
import { advisorScenarios } from "@/data/advisorMock";
import { products } from "@/data/products";
import { ChatDateChip, ChatMessage, withGroupedAvatars } from "./ChatMessage";
import { TypingIndicator } from "./TypingIndicator";
import { ProductSuggestionCard } from "./ProductSuggestionCard";
import { BudgetGuideFlow } from "./BudgetGuideFlow";
import { InspectorChatShell } from "./InspectorChatShell";
import { ComparisonDialog } from "@/components/compare/ComparisonDialog";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { AGENT_NAME, AGENT_ROLE } from "@/lib/constants";
import { useChatMessageMotion } from "@/hooks/useChatMessageMotion";
import { cn } from "@/lib/cn";
import type { AdvisorMessage } from "@/types/advisor";

gsap.registerPlugin(useGSAP);

const SCENARIO_SHORT: Record<string, string> = {
  "pc-gamer-budget": "PC gamer",
  "webcam-home": "Webcam",
  "laptop-gamer": "Portátil",
  "pos-business": "POS",
  "first-gamer-setup": "Setup",
  "unsure-product": "¿Me sirve?",
};

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AdvisorPanel() {
  const rootRef = useRef<HTMLDivElement>(null);
  const chatStageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const tabsId = useId();

  const [activeId, setActiveId] = useState(advisorScenarios[0].id);
  const [budgetRange, setBudgetRange] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showProducts, setShowProducts] = useState(false);
  const runIdRef = useRef(0);

  const scenario =
    advisorScenarios.find((s) => s.id === activeId) ?? advisorScenarios[0];
  const suggestedProducts = scenario.messages
    .flatMap((m) => m.productIds ?? [])
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => !!p);

  const ctx = scenario.context;

  useChatMessageMotion(bodyRef, {
    resetKey: `${scenario.id}-${visibleIds.join(",")}`,
    visibleIds,
    dependencies: [isTyping, showProducts],
  });

  const playScenario = useCallback(async (messages: AdvisorMessage[], runId: number) => {
    if (prefersReducedMotion()) {
      setVisibleIds(messages.map((m) => m.id));
      setIsTyping(false);
      setShowProducts(true);
      return;
    }

    setVisibleIds([]);
    setShowProducts(false);
    setIsTyping(false);

    for (let i = 0; i < messages.length; i++) {
      if (runIdRef.current !== runId) return;
      const msg = messages[i];

      if (msg.role === "user") {
        await new Promise((r) => setTimeout(r, i === 0 ? 220 : 480));
        if (runIdRef.current !== runId) return;
        setVisibleIds((prev) => [...prev, msg.id]);
        await new Promise((r) => setTimeout(r, 280));
      } else {
        setIsTyping(true);
        await new Promise((r) => setTimeout(r, 900));
        if (runIdRef.current !== runId) return;
        setIsTyping(false);
        setVisibleIds((prev) => [...prev, msg.id]);
        await new Promise((r) => setTimeout(r, 320));
      }
    }

    if (runIdRef.current === runId) setShowProducts(true);
  }, []);

  useEffect(() => {
    const runId = ++runIdRef.current;
    void playScenario(scenario.messages, runId);
    return () => {
      // Invalidate in-flight scenario without reading a stale ref binding in cleanup.
      runIdRef.current = runId + 1;
    };
  }, [scenario.id, scenario.messages, playScenario]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [visibleIds, isTyping, showProducts]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const hero = root.querySelectorAll("[data-advisor-hero]");
        const tabs = root.querySelectorAll("[data-advisor-tab]");
        const stage = chatStageRef.current;

        gsap.fromTo(
          hero,
          { autoAlpha: 0, y: 18 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: "power3.out",
          }
        );
        gsap.fromTo(
          tabs,
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.04,
            delay: 0.18,
            ease: "power2.out",
          }
        );
        if (stage) {
          gsap.fromTo(
            stage,
            { autoAlpha: 0, y: 22, filter: "blur(6px)" },
            {
              autoAlpha: 1,
              y: 0,
              filter: "blur(0px)",
              duration: 0.65,
              delay: 0.28,
              ease: "power3.out",
            }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  useGSAP(
    () => {
      const stage = chatStageRef.current;
      if (!stage || prefersReducedMotion()) return;

      gsap.fromTo(
        stage,
        { autoAlpha: 0.55, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out" }
      );
    },
    { dependencies: [activeId], scope: chatStageRef, revertOnUpdate: true }
  );

  const visibleMessages = scenario.messages.filter((m) => visibleIds.includes(m.id));
  const grouped = withGroupedAvatars(visibleMessages);
  const lastVisible = visibleMessages[visibleMessages.length - 1];
  const productsReady =
    showProducts &&
    suggestedProducts.length > 0 &&
    lastVisible?.role === "advisor" &&
    !isTyping;

  return (
    <div ref={rootRef} className="mx-auto w-full max-w-5xl">
      {/* Hero mínimo */}
      <header className="mb-6 flex flex-col items-start gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3.5" data-advisor-hero>
          <div className="relative shrink-0">
            <InspectorAvatar
              size="lg"
              priority
              className="border border-gt-border-accent shadow-[0_0_28px_rgba(245,196,0,0.18)]"
            />
            <span className="absolute right-0.5 bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-gt-bg bg-gt-success pulse-dot" />
          </div>
          <div>
            <p className="type-kicker text-gt-yellow">
              Asesoría en vivo
            </p>
            <h1 className="type-h3 mt-1 text-foreground">
              {AGENT_NAME}
            </h1>
            <p className="type-caption mt-0.5 text-gt-text-secondary sm:type-body-sm">{AGENT_ROLE}</p>
          </div>
        </div>

        <p
          data-advisor-hero
          className="type-kicker max-w-xs text-left text-gt-text-muted sm:text-right"
        >
          Elegí un escenario · mirá cómo filtra
        </p>
      </header>

      {/* Escenarios */}
      <div
        className="mb-4 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="tablist"
        aria-label="Escenarios de asesoría"
        id={tabsId}
      >
        {advisorScenarios.map((s) => {
          const active = s.id === activeId;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-advisor-tab
              onClick={() => setActiveId(s.id)}
              className={cn(
                "shrink-0 cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-[border-color,background-color,color,box-shadow] duration-200 touch-manipulation",
                active
                  ? "border-gt-yellow bg-gt-yellow/10 text-gt-yellow shadow-[0_0_20px_rgba(245,196,0,0.12)]"
                  : "border-gt-border bg-gt-surface/50 text-gt-text-secondary hover:border-gt-border-accent hover:text-foreground"
              )}
            >
              <span className="block font-display text-sm font-bold tracking-tight">
                {SCENARIO_SHORT[s.id] ?? s.label.split(" ").slice(0, 3).join(" ")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Contexto compacto */}
      {ctx && (
        <div
          key={scenario.id}
          className="mb-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-gt-border/70 bg-gt-border/30"
          data-advisor-hero
        >
          {[
            { icon: Target, label: "Uso", value: ctx.uso },
            { icon: Wallet, label: "Presupuesto", value: ctx.presupuesto },
            { icon: Flag, label: "Prioridad", value: ctx.prioridad },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-gt-bg/90 px-3 py-2.5 sm:px-4 sm:py-3"
            >
              <div className="flex items-center gap-1.5 type-kicker text-gt-text-muted">
                <item.icon className="h-3 w-3 text-gt-yellow" aria-hidden />
                {item.label}
              </div>
              <p className="mt-1 line-clamp-2 text-xs font-medium text-foreground sm:text-sm">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Chat stage */}
      <div ref={chatStageRef}>
        <InspectorChatShell
          vivid
          className="min-h-[min(70dvh,36rem)] border border-gt-border-accent"
          status={isTyping ? "typing" : "online"}
          statusLabel={isTyping ? "escribiendo…" : "en línea"}
          bodyRef={bodyRef}
          bodyClassName="min-h-[min(46dvh,22rem)] max-h-[min(52dvh,28rem)]"
          footer={
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2" aria-hidden>
                <div className="h-11 min-w-0 flex-1 rounded-full border border-gt-yellow/15 bg-[#16161A] px-4 text-sm leading-[2.75rem] text-gt-text-muted">
                  Escribe un mensaje…
                </div>
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gt-yellow text-gt-bg shadow-[0_0_16px_rgba(245,196,0,0.28)]">
                  <Send className="h-4 w-4" />
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button className="flex-1 border-0" asChild>
                  <a
                    href={buildWhatsAppUrl({
                      type: "advisor",
                      scenario: scenario.label,
                      productNames: suggestedProducts.map((p) => p.name),
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Seguir por WhatsApp
                  </a>
                </Button>
                {suggestedProducts.length >= 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setCompareOpen(true)}
                  >
                    <GitCompareArrows className="h-4 w-4" />
                    Comparar
                  </Button>
                )}
              </div>
            </div>
          }
        >
          {grouped.length > 0 && <ChatDateChip vivid />}
          {grouped.map(({ message, showAvatar }, index) => (
            <ChatMessage
              key={message.id}
              message={message}
              showAvatar={showAvatar}
              time={`11:${String(42 + index).padStart(2, "0")}`}
              status="read"
              vivid
            />
          ))}

          {isTyping && <TypingIndicator />}

          {productsReady && (
            <div
              data-chat-message
              data-message-id={`products-${scenario.id}`}
              data-role="advisor"
              className="space-y-2.5 pt-1"
            >
              <div className="flex items-center justify-between gap-2 px-1">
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
                {suggestedProducts.map((p) => (
                  <ProductSuggestionCard key={p.slug} product={p} compact />
                ))}
              </div>
            </div>
          )}
        </InspectorChatShell>
      </div>

      <div className="mt-6 sm:mt-8">
        <BudgetGuideFlow selectedRange={budgetRange} onSelect={setBudgetRange} />
      </div>

      <ComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        products={suggestedProducts}
        context={ctx}
        scenarioLabel={scenario.label}
      />
    </div>
  );
}
