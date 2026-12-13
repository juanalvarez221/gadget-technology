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
import { chatbotWelcomeMessage } from "@/data/chatbotMock";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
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
import { useInspectorChat } from "@/hooks/useInspectorChat";
import { cn } from "@/lib/cn";
import type { AdvisorMessage } from "@/types/advisor";
import type { Product } from "@/types/product";

gsap.registerPlugin(useGSAP);

type Mode = "live" | "demos";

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

function productsFromIds(catalog: Product[], ids?: string[]): Product[] {
  if (!ids?.length) return [];
  return ids
    .map((id) => catalog.find((p) => p.slug === id))
    .filter((p): p is NonNullable<typeof p> => !!p);
}

export function AdvisorPanel() {
  const rootRef = useRef<HTMLDivElement>(null);
  const chatStageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabsId = useId();

  const [mode, setMode] = useState<Mode>("live");
  const [activeId, setActiveId] = useState(advisorScenarios[0].id);
  const [budgetRange, setBudgetRange] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareProducts, setCompareProducts] = useState<Product[]>([]);
  const [visibleIds, setVisibleIds] = useState<string[]>([]);
  const [isTypingDemo, setIsTypingDemo] = useState(false);
  const [showProducts, setShowProducts] = useState(false);
  const runIdRef = useRef(0);
  const catalog = useCatalogProducts();

  const live = useInspectorChat(chatbotWelcomeMessage);

  const scenario =
    advisorScenarios.find((s) => s.id === activeId) ?? advisorScenarios[0];
  const suggestedProducts = scenario.messages
    .flatMap((m) => m.productIds ?? [])
    .map((slug) => catalog.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => !!p);

  const ctx = scenario.context;

  const liveGrouped = withGroupedAvatars(live.messages);
  const demoVisible = scenario.messages.filter((m) => visibleIds.includes(m.id));
  const demoGrouped = withGroupedAvatars(demoVisible);

  useChatMessageMotion(bodyRef, {
    resetKey:
      mode === "live"
        ? `live-${live.messages.map((m) => m.id).join(",")}`
        : `${scenario.id}-${visibleIds.join(",")}`,
    visibleIds:
      mode === "live" ? live.messages.map((m) => m.id) : visibleIds,
    dependencies: [
      mode,
      live.isTyping,
      isTypingDemo,
      showProducts,
      live.messages.length,
    ],
  });

  const playScenario = useCallback(
    async (messages: AdvisorMessage[], runId: number) => {
      if (prefersReducedMotion()) {
        setVisibleIds(messages.map((m) => m.id));
        setIsTypingDemo(false);
        setShowProducts(true);
        return;
      }

      setVisibleIds([]);
      setShowProducts(false);
      setIsTypingDemo(false);

      for (let i = 0; i < messages.length; i++) {
        if (runIdRef.current !== runId) return;
        const msg = messages[i]!;

        if (msg.role === "user") {
          await new Promise((r) => setTimeout(r, i === 0 ? 220 : 480));
          if (runIdRef.current !== runId) return;
          setVisibleIds((prev) => [...prev, msg.id]);
          await new Promise((r) => setTimeout(r, 280));
        } else {
          setIsTypingDemo(true);
          await new Promise((r) => setTimeout(r, 900));
          if (runIdRef.current !== runId) return;
          setIsTypingDemo(false);
          setVisibleIds((prev) => [...prev, msg.id]);
          await new Promise((r) => setTimeout(r, 320));
        }
      }

      if (runIdRef.current === runId) setShowProducts(true);
    },
    []
  );

  useEffect(() => {
    if (mode !== "demos") return;
    const runId = ++runIdRef.current;
    void playScenario(scenario.messages, runId);
    return () => {
      runIdRef.current = runId + 1;
    };
  }, [mode, scenario.id, scenario.messages, playScenario]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [
    mode,
    visibleIds,
    isTypingDemo,
    showProducts,
    live.messages,
    live.isTyping,
    live.activeHandoff,
  ]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const hero = root.querySelectorAll("[data-advisor-hero]");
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
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  useEffect(() => {
    if (mode === "live") {
      const t = window.setTimeout(() => inputRef.current?.focus(), 200);
      return () => window.clearTimeout(t);
    }
  }, [mode]);

  const openCompare = (ids?: string[]) => {
    const list =
      mode === "live"
        ? productsFromIds(catalog, ids ?? live.lastProductIds)
        : suggestedProducts;
    if (list.length < 2) return;
    setCompareProducts(list);
    setCompareOpen(true);
  };

  const typing = mode === "live" ? live.isTyping : isTypingDemo;
  const lastDemo = demoVisible[demoVisible.length - 1];
  const productsReady =
    mode === "demos" &&
    showProducts &&
    suggestedProducts.length > 0 &&
    lastDemo?.role === "advisor" &&
    !isTypingDemo;

  return (
    <div ref={rootRef} className="mx-auto flex w-full max-w-5xl flex-col">
      <header className="mb-4 flex shrink-0 flex-col items-start gap-4 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3.5" data-advisor-hero>
          <div className="relative shrink-0">
            <InspectorAvatar
              size="lg"
              priority
              className="border border-gt-border-accent shadow-[0_0_28px_rgba(255,120,0,0.18)]"
            />
            <span className="absolute right-0.5 bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-gt-bg bg-gt-success pulse-dot" />
          </div>
          <div>
            <p className="type-kicker text-gt-yellow">Asesoría en vivo</p>
            <h1 className="type-h3 mt-1 text-foreground">{AGENT_NAME}</h1>
            <p className="type-caption mt-0.5 text-gt-text-secondary sm:type-body-sm">
              {AGENT_ROLE}
            </p>
          </div>
        </div>

        <div
          data-advisor-hero
          className="inline-flex rounded-xl border border-gt-border bg-gt-surface/40 p-1"
          role="tablist"
          aria-label="Modo de asesoría"
        >
          {(
            [
              { id: "live", label: "Consultar" },
              { id: "demos", label: "Ejemplos" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              onClick={() => setMode(item.id)}
              className={cn(
                "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                mode === item.id
                  ? "bg-gt-yellow/15 text-gt-yellow"
                  : "text-gt-text-muted hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {mode === "demos" && (
        <>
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
                  onClick={() => setActiveId(s.id)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-[border-color,background-color,color,box-shadow] duration-200 touch-manipulation",
                    active
                      ? "border-gt-yellow bg-gt-yellow/10 text-gt-yellow shadow-[0_0_20px_rgba(255,120,0,0.12)]"
                      : "border-gt-border bg-gt-surface/50 text-gt-text-secondary hover:border-gt-border-accent hover:text-foreground"
                  )}
                >
                  <span className="block font-display text-sm font-bold tracking-tight">
                    {SCENARIO_SHORT[s.id] ??
                      s.label.split(" ").slice(0, 3).join(" ")}
                  </span>
                </button>
              );
            })}
          </div>

          {ctx && (
            <div
              key={scenario.id}
              className="mb-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-gt-border/70 bg-gt-border/30"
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
        </>
      )}

      <div ref={chatStageRef} className="flex w-full flex-col">
        <InspectorChatShell
          vivid
          sessionLayout="card"
          className={cn(
            "flex w-full flex-col border border-gt-border-accent",
            /* Session owns the phone screen below chrome; tall card on desktop */
            "h-[min(72dvh,40rem)] min-h-[22rem] md:h-[min(70dvh,42rem)]"
          )}
          status={typing ? "typing" : "online"}
          statusLabel={typing ? "escribiendo…" : "en línea"}
          bodyRef={bodyRef}
          bodyClassName="min-h-0 flex-1"
          footer={
            mode === "live" ? (
              <div className="flex flex-col gap-2.5">
                {live.activeHandoff && (
                  <a
                    href={live.activeHandoff.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {live.activeHandoff.reason === "refurbished_paused"
                      ? "Consultar 2da por WhatsApp"
                      : "Continuar por WhatsApp"}
                  </a>
                )}
                <form className="flex items-center gap-2" onSubmit={live.send}>
                  <label htmlFor={`${tabsId}-live-input`} className="sr-only">
                    Escribí tu consulta
                  </label>
                  <input
                    ref={inputRef}
                    id={`${tabsId}-live-input`}
                    type="text"
                    value={live.draft}
                    onChange={(e) => live.setDraft(e.target.value)}
                    maxLength={500}
                    autoComplete="off"
                    disabled={live.isSending}
                    placeholder="Contame qué buscás, el uso y un tope en COP…"
                    className="h-11 min-w-0 flex-1 rounded-full border border-gt-yellow/15 bg-[#16161A] px-4 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow/70 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!live.canSend}
                    aria-label="Enviar"
                    className={cn(
                      "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gt-yellow text-gt-bg",
                      live.canSend ? "opacity-100" : "cursor-not-allowed opacity-45"
                    )}
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 sm:flex-row">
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
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setMode("live")}
                >
                  Probar chat en vivo
                </Button>
              </div>
            )
          }
        >
          {mode === "live" ? (
            <>
              {liveGrouped.length > 0 && <ChatDateChip vivid />}
              {liveGrouped.map(({ message, showAvatar }) => {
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
                      <div className="space-y-2 pl-10">
                        {suggested.length >= 2 && (
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openCompare(message.productIds)}
                            >
                              <GitCompareArrows className="h-3.5 w-3.5" />
                              Comparar
                            </Button>
                          </div>
                        )}
                        <div className="grid gap-2">
                          {suggested.map((p, index) => (
                            <ProductSuggestionCard
                              key={p.slug}
                              product={p}
                              featured={index === 0}
                              alternative={suggested.length > 1 && index > 0}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {live.isTyping && <TypingIndicator />}
            </>
          ) : (
            <>
              {demoGrouped.length > 0 && <ChatDateChip vivid />}
              {demoGrouped.map(({ message, showAvatar }, index) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  showAvatar={showAvatar}
                  time={`11:${String(42 + index).padStart(2, "0")}`}
                  status="read"
                  vivid
                />
              ))}
              {isTypingDemo && <TypingIndicator />}
              {productsReady && (
                <div className="space-y-2.5 pt-1">
                  <p className="type-kicker px-1 text-gt-text-secondary">
                    Del catálogo
                  </p>
                  <div className="grid gap-2">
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
            </>
          )}
        </InspectorChatShell>
      </div>

      <div className="mt-6 shrink-0 sm:mt-8">
        <BudgetGuideFlow selectedRange={budgetRange} onSelect={setBudgetRange} />
      </div>

      <ComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        products={compareProducts}
        context={mode === "demos" ? ctx : undefined}
        scenarioLabel={
          mode === "demos" ? scenario.label : "Consulta con el Inspector"
        }
      />
    </div>
  );
}
