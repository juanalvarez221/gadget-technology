"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircuitBoard,
  Cpu,
  Gauge,
  HardDrive,
  MemoryStick,
  PartyPopper,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Zap,
} from "lucide-react";
import { PcChassisAssembly } from "@/components/home/PcChassisAssembly";
import { GuidedProgress, PcBuilderCoach } from "@/components/home/PcBuilderCoach";
import { ProductImage } from "@/components/shared/ProductImage";
import { Button } from "@/components/ui/button";
import {
  PC_BUDGET_TIERS,
  PC_BUILD_SCENARIOS,
  PC_BUILD_SLOTS,
  type PcBudgetTier,
  type PcBuildMode,
  type PcBuildSlot,
} from "@/data/pcBuilder";
import {
  buildCompatibilityNotes,
  buildTotal,
  filledSlotsCount,
  getBuildProducts,
  rankPartsForSlot,
  suggestFullBuild,
  type BuildSelection,
} from "@/lib/pcBuildEngine";
import {
  budgetCard,
  coachMessage,
  extrasNote,
  expertSpecChips,
  guidedStepLabel,
  scenarioCard,
  slotLabel,
  slotTitle,
  slotTip,
  type GuidedPhase,
} from "@/lib/pcBuilderCopy";
import { useCart } from "@/hooks/useCart";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { notifyKitAddedToCart } from "@/lib/cartToast";
import { formatMoney } from "@/lib/formatMoney";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

const SLOT_ICON: Record<PcBuildSlot, typeof CircuitBoard> = {
  motherboard: CircuitBoard,
  gpu: Gauge,
  ram: MemoryStick,
  storage: HardDrive,
  psu: Zap,
};

const ASSEMBLE_ORDER: PcBuildSlot[] = [
  "motherboard",
  "gpu",
  "ram",
  "storage",
  "psu",
];

function ModeTabs({
  mode,
  onChange,
}: {
  mode: PcBuildMode;
  onChange: (m: PcBuildMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Modo de armado"
      className="inline-flex rounded-xl border border-gt-border bg-black/40 p-1"
    >
      {(
        [
          {
            id: "guided" as const,
            label: "Guiado",
            hint: "Sin tecnicismos",
          },
          {
            id: "expert" as const,
            label: "Experto",
            hint: "Specs y slots",
          },
        ] as const
      ).map((t) => {
        const active = mode === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cn(
              "rounded-lg px-3.5 py-2 text-left transition-colors touch-manipulation sm:min-w-[7.75rem]",
              active
                ? "bg-gt-yellow/15 text-gt-yellow"
                : "text-gt-text-secondary hover:text-foreground"
            )}
          >
            <span className="block font-display text-sm font-bold leading-none">{t.label}</span>
            <span className="mt-0.5 block type-kicker opacity-70">
              {t.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SlotRail({
  mode,
  selection,
  active,
  onSelect,
}: {
  mode: PcBuildMode;
  selection: BuildSelection;
  active: PcBuildSlot;
  onSelect: (s: PcBuildSlot) => void;
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:pb-0">
      {PC_BUILD_SLOTS.map((slot) => {
        const Icon = SLOT_ICON[slot.id];
        const filled = Boolean(selection[slot.id]);
        const isActive = active === slot.id;
        return (
          <button
            key={slot.id}
            type="button"
            onClick={() => onSelect(slot.id)}
            className={cn(
              "flex min-w-[7.5rem] shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-[border-color,background-color] touch-manipulation sm:min-w-0 sm:w-full",
              isActive
                ? "border-gt-yellow bg-gt-yellow/10"
                : filled
                  ? "border-gt-success/35 bg-gt-success/5"
                  : "border-gt-border/70 bg-black/25 hover:border-gt-border-accent"
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                isActive
                  ? "border-gt-yellow/40 text-gt-yellow"
                  : filled
                    ? "border-gt-success/30 text-gt-success"
                    : "border-gt-border text-gt-text-muted"
              )}
            >
              {filled && !isActive ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Icon className="h-3.5 w-3.5" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate type-kicker text-gt-text-muted">
                {slotLabel(mode, slot.id)}
              </span>
              <span
                className={cn(
                  "block truncate text-xs font-semibold",
                  isActive ? "text-gt-yellow" : "text-foreground"
                )}
              >
                {slotTitle(mode, slot.id)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function PcBuilderSimulator({
  initialMode = "guided",
}: {
  initialMode?: PcBuildMode;
}) {
  const { add } = useCart();
  const catalog = useCatalogProducts();
  const stageRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<PcBuildMode>(initialMode);
  const [guidedPhase, setGuidedPhase] = useState<GuidedPhase>(
    initialMode === "expert" ? "assemble" : "welcome"
  );
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [budgetTier, setBudgetTier] = useState<PcBudgetTier | null>(null);
  const [recommended, setRecommended] = useState<BuildSelection>({});
  const [selection, setSelection] = useState<BuildSelection>({});
  const [activeSlot, setActiveSlot] = useState<PcBuildSlot>("motherboard");
  const [addedFlash, setAddedFlash] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);

  const scenario = PC_BUILD_SCENARIOS.find((s) => s.id === scenarioId) ?? null;
  const productsInBuild = useMemo(
    () => getBuildProducts(selection, catalog),
    [selection, catalog]
  );
  const productsBySlot = useMemo(() => {
    const map: Partial<Record<PcBuildSlot, (typeof productsInBuild)[number]>> = {};
    for (const p of productsInBuild) {
      const t = p.filterSpecs.componentType as PcBuildSlot | undefined;
      if (t && PC_BUILD_SLOTS.some((s) => s.id === t)) map[t] = p;
    }
    return map;
  }, [productsInBuild]);
  const total = useMemo(() => buildTotal(selection, catalog), [selection, catalog]);
  const notes = useMemo(
    () => buildCompatibilityNotes(selection, catalog, mode),
    [selection, catalog, mode]
  );
  const filled = filledSlotsCount(selection);
  const complete = filled === PC_BUILD_SLOTS.length;

  const isAssembling =
    mode === "expert" || guidedPhase === "assemble" || guidedPhase === "complete";

  const coach = coachMessage(mode, guidedPhase, {
    slot: activeSlot,
    scenarioId,
    filled,
    total,
  });

  const ranked = useMemo(
    () =>
      rankPartsForSlot({
        slot: activeSlot,
        scenarioId,
        budgetTier,
        selection,
        mode,
        catalog,
        limit: mode === "guided" ? 4 : 6,
      }),
    [activeSlot, scenarioId, budgetTier, selection, mode, catalog]
  );

  const recommendedSlug = recommended[activeSlot];
  const recommendedProduct = ranked.find((r) => r.product.slug === recommendedSlug)?.product;

  const stageKey = `${mode}-${guidedPhase}-${activeSlot}-${showAlternatives}`;

  useGSAP(
    () => {
      const el = stageRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          el.querySelectorAll("[data-stage-el]"),
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.4,
            stagger: 0.05,
            ease: "power3.out",
          }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [stageKey], revertOnUpdate: true }
  );

  const resetAll = () => {
    setGuidedPhase(mode === "guided" ? "welcome" : "assemble");
    setScenarioId(null);
    setBudgetTier(null);
    setRecommended({});
    setSelection({});
    setActiveSlot("motherboard");
    setAddedFlash(false);
    setShowAlternatives(false);
  };

  const switchMode = (next: PcBuildMode) => {
    setMode(next);
    setAddedFlash(false);
    setShowAlternatives(false);
    if (next === "expert") {
      setGuidedPhase("assemble");
    } else if (filled === 0 && !scenarioId) {
      setGuidedPhase("welcome");
    } else if (complete) {
      setGuidedPhase("complete");
    } else if (scenarioId && budgetTier) {
      setGuidedPhase("assemble");
    } else if (scenarioId) {
      setGuidedPhase("budget");
    } else {
      setGuidedPhase("use");
    }
  };

  const pickScenario = (id: string) => {
    setScenarioId(id);
    setGuidedPhase("budget");
  };

  const pickBudget = (tier: PcBudgetTier) => {
    if (!scenarioId) return;
    setBudgetTier(tier);
    const kit = suggestFullBuild({ scenarioId, budgetTier: tier, catalog });
    setRecommended(kit);
    setSelection({});
    setActiveSlot("motherboard");
    setGuidedPhase("assemble");
    setShowAlternatives(false);
  };

  const applyPart = (slug: string) => {
    const nextSelection = { ...selection, [activeSlot]: slug };

    setSelection((prev) => {
      const next = { ...prev, [activeSlot]: slug };
      if (activeSlot === "motherboard" && prev.ram) {
        const ok = rankPartsForSlot({
          slot: "ram",
          scenarioId,
          budgetTier,
          selection: next,
          mode,
          catalog,
          limit: 20,
        }).some((r) => r.product.slug === prev.ram);
        if (!ok) delete next.ram;
      }
      if (activeSlot === "gpu" && prev.psu) {
        const ok = rankPartsForSlot({
          slot: "psu",
          scenarioId,
          budgetTier,
          selection: next,
          mode,
          catalog,
          limit: 20,
        }).some((r) => r.product.slug === prev.psu);
        if (!ok) delete next.psu;
      }
      return next;
    });

    setShowAlternatives(false);

    const allFilled = PC_BUILD_SLOTS.every((s) => nextSelection[s.id]);

    if (mode === "guided") {
      if (allFilled) {
        setGuidedPhase("complete");
      } else {
        const next = ASSEMBLE_ORDER.find((s) => !nextSelection[s]) ?? "motherboard";
        setActiveSlot(next);
      }
    } else if (!allFilled) {
      const next = ASSEMBLE_ORDER.find((s) => !nextSelection[s]);
      if (next) setActiveSlot(next);
    }
  };

  const addKitToCart = () => {
    for (const p of productsInBuild) add(p.slug, 1);
    setAddedFlash(true);
    window.setTimeout(() => setAddedFlash(false), 2200);
    notifyKitAddedToCart(productsInBuild.length);
  };

  const waUrl = buildWhatsAppUrl({
    type: "pc-build",
    scenario: scenario?.label ?? "Armado personalizado",
    productNames: productsInBuild.map((p) => p.name),
    total,
  });

  const alternatives = ranked.filter(
    (r) => r.product.slug !== recommendedSlug || mode === "expert"
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:gap-4 sm:p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ModeTabs mode={mode} onChange={switchMode} />
              <div className="flex items-center gap-2">
                {(scenarioId || filled > 0 || guidedPhase !== "welcome") && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gt-border/80 bg-gt-bg/40 text-gt-text-muted transition hover:border-gt-yellow/40 hover:text-gt-yellow"
                    aria-label="Reiniciar armado"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {mode === "guided" && guidedPhase !== "welcome" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between type-kicker text-gt-text-muted">
                  <span>{guidedStepLabel(guidedPhase)}</span>
                  <span>
                    {filled}/{PC_BUILD_SLOTS.length} piezas
                  </span>
                </div>
                <GuidedProgress phase={guidedPhase} />
              </div>
            )}

            <PcBuilderCoach
              mode={mode}
              phase={guidedPhase}
              headline={coach.headline}
              body={coach.body}
            />

            <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.2fr)] lg:gap-6 xl:grid-cols-[minmax(200px,0.75fr)_minmax(240px,0.9fr)_minmax(0,1.15fr)]">
              {/* Chassis */}
              <div className="order-1 flex flex-col items-center justify-center rounded-2xl border border-gt-yellow/15 bg-black/40 p-3 sm:p-4 xl:order-2">
                <div className="mb-2 flex w-full items-center justify-between gap-2 px-0.5">
                  <span className="type-kicker text-gt-text-muted">
                    {mode === "guided" ? "Tu gabinete" : "Chassis · bay map"}
                  </span>
                  <span className="font-mono text-xs font-bold text-gt-yellow">
                    {total > 0 ? formatMoney(total) : "—"}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-gt-border/80">
                  <div
                    className="h-full rounded-full bg-gt-yellow transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
                    style={{ width: `${(filled / PC_BUILD_SLOTS.length) * 100}%` }}
                  />
                </div>
                <PcChassisAssembly
                  className="mt-3 w-full max-w-[260px] sm:max-w-[280px] lg:max-w-none"
                  mode={mode}
                  selection={selection}
                  recommended={recommended}
                  productsBySlot={productsBySlot}
                  activeSlot={activeSlot}
                  onSelectSlot={(s) => {
                    setActiveSlot(s);
                    if (mode === "guided" && isAssembling) setGuidedPhase("assemble");
                    setShowAlternatives(false);
                  }}
                />
              </div>

              {/* Rail */}
              <div className="order-2 flex min-h-0 flex-col gap-3 xl:order-1">
                {isAssembling && (
                  <SlotRail
                    mode={mode}
                    selection={selection}
                    active={activeSlot}
                    onSelect={(s) => {
                      setActiveSlot(s);
                      setShowAlternatives(false);
                    }}
                  />
                )}

                <p className="flex items-start gap-2 text-xs leading-snug text-gt-text-muted">
                  <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gt-yellow/80" />
                  {extrasNote(mode)}
                </p>

                {notes.length > 0 && filled > 0 && (
                  <div className="space-y-1">
                    {notes.slice(0, 2).map((n) => (
                      <p
                        key={n}
                        className="flex items-start gap-1.5 text-xs text-gt-success"
                      >
                        <Check className="mt-0.5 h-3 w-3 shrink-0" />
                        {n}
                      </p>
                    ))}
                  </div>
                )}

                {complete && (
                  <div className="mt-auto flex flex-col gap-2 border-t border-gt-border/70 pt-3">
                    <Button type="button" className="w-full" onClick={addKitToCart}>
                      {addedFlash ? (
                        <>
                          <Check className="h-4 w-4" />
                          En el carrito
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          {mode === "guided" ? "Quiero este kit" : "Agregar BOM"}
                        </>
                      )}
                    </Button>
                    <Button type="button" variant="outline" className="w-full" asChild>
                      <a href={waUrl} target="_blank" rel="noopener noreferrer">
                        {mode === "guided"
                          ? "Pedir CPU y gabinete"
                          : "Cotizar CPU + chasis"}
                        <ArrowRight className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                )}
              </div>

              {/* Stage */}
              <div
                ref={stageRef}
                className="order-3 min-h-[min(36dvh,320px)] rounded-2xl border border-gt-border/70 bg-gt-bg/55 p-3 backdrop-blur-[2px] sm:min-h-[min(40dvh,360px)] sm:p-4 lg:p-5"
              >
                {mode === "guided" && guidedPhase === "welcome" && (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <div
                      data-stage-el
                      className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gt-yellow/30 bg-gt-yellow/10 text-3xl"
                    >
                      🧩
                    </div>
                    <h3
                      data-stage-el
                      className="mt-5 font-display text-xl font-bold text-foreground"
                    >
                      Empezá sin saber nada
                    </h3>
                    <p
                      data-stage-el
                      className="mt-2 max-w-xs text-sm text-gt-text-secondary"
                    >
                      Te hacemos 3 preguntas simples y armamos el rompecabezas contigo.
                    </p>
                    <Button
                      data-stage-el
                      type="button"
                      className="mt-8 w-full max-w-xs"
                      onClick={() => setGuidedPhase("use")}
                    >
                      Comenzar
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {mode === "guided" && guidedPhase === "use" && (
                  <div className="flex h-full flex-col">
                    <p
                      data-stage-el
                      className="type-kicker text-gt-text-muted"
                    >
                      1 de 3 · Uso principal
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3">
                      {PC_BUILD_SCENARIOS.map((s) => {
                        const card = scenarioCard("guided", s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            data-stage-el
                            onClick={() => pickScenario(s.id)}
                            className="group flex flex-col items-start rounded-xl border border-gt-border/80 bg-black/30 p-3.5 text-left transition-[border-color,background-color,transform] duration-200 hover:border-gt-yellow/50 hover:bg-gt-yellow/5 active:scale-[0.98] sm:p-4"
                          >
                            <span className="text-2xl" aria-hidden>
                              {card.emoji}
                            </span>
                            <span className="mt-2 font-display text-base font-bold text-foreground sm:text-lg">
                              {card.label}
                            </span>
                            <span className="mt-1 text-xs leading-snug text-gt-text-secondary">
                              {card.blurb}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {mode === "guided" && guidedPhase === "budget" && (
                  <div className="flex h-full flex-col">
                    <p
                      data-stage-el
                      className="type-kicker text-gt-text-muted"
                    >
                      2 de 3 · Presupuesto · {scenario?.label}
                    </p>
                    <div className="mt-3 flex flex-col gap-2.5">
                      {PC_BUDGET_TIERS.map((t) => {
                        const card = budgetCard("guided", t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            data-stage-el
                            onClick={() => pickBudget(t.id)}
                            className="flex items-center justify-between gap-3 rounded-xl border border-gt-border/80 bg-black/30 px-4 py-3.5 text-left transition-[border-color,background-color] hover:border-gt-yellow/50 hover:bg-gt-yellow/5 active:scale-[0.99]"
                          >
                            <span>
                              <span className="block font-display text-base font-bold text-foreground">
                                {card.label}
                              </span>
                              <span className="mt-0.5 block text-xs text-gt-text-secondary">
                                {card.blurb}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="type-caption block font-mono text-gt-text-muted">
                                hasta
                              </span>
                              <span className="font-mono text-sm font-bold text-gt-yellow">
                                {formatMoney(t.cap)}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {mode === "guided" && guidedPhase === "complete" && (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <div
                      data-stage-el
                      className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gt-success/40 bg-gt-success/15 text-gt-success"
                    >
                      <PartyPopper className="h-7 w-7" />
                    </div>
                    <h3
                      data-stage-el
                      className="mt-4 font-display text-xl font-bold text-foreground"
                    >
                      ¡Armaste tu PC!
                    </h3>
                    <p data-stage-el className="mt-2 font-mono text-lg font-bold text-gt-yellow">
                      {formatMoney(total)}
                    </p>
                    <p
                      data-stage-el
                      className="mt-2 max-w-sm text-sm text-gt-text-secondary"
                    >
                      Las 5 piezas encajan. Podés agregarlas al carrito o pedirnos procesador y
                      gabinete por WhatsApp.
                    </p>
                    <Button
                      data-stage-el
                      type="button"
                      variant="outline"
                      className="mt-6"
                      onClick={() => {
                        setGuidedPhase("assemble");
                        setActiveSlot("motherboard");
                      }}
                    >
                      Cambiar alguna pieza
                    </Button>
                  </div>
                )}

                {isAssembling && guidedPhase !== "complete" && (
                  <div className="flex h-full flex-col">
                    <div data-stage-el className="flex items-start justify-between gap-2">
                      <div>
                        <p className="type-kicker text-gt-text-muted">
                          {mode === "guided"
                            ? `3 de 3 · Pieza ${PC_BUILD_SLOTS.find((s) => s.id === activeSlot)!.order + 1}/5`
                            : slotLabel(mode, activeSlot)}
                        </p>
                        <h3 className="mt-0.5 font-display text-lg font-bold text-foreground">
                          {slotTitle(mode, activeSlot)}
                        </h3>
                        <p className="mt-1 max-w-sm text-xs text-gt-text-secondary">
                          {slotTip(mode, activeSlot)}
                        </p>
                      </div>
                    </div>

                    {/* Recomendación guiada — hero */}
                    {mode === "guided" &&
                      recommendedProduct &&
                      !selection[activeSlot] && (
                        <div data-stage-el className="mt-4">
                          <button
                            type="button"
                            onClick={() => applyPart(recommendedProduct.slug)}
                            className="group flex w-full items-center gap-3 rounded-xl border-2 border-gt-yellow/60 bg-gt-yellow/10 p-3 text-left shadow-[0_0_32px_rgba(245,196,0,0.12)] transition-[transform,box-shadow] hover:shadow-[0_0_40px_rgba(245,196,0,0.18)] active:scale-[0.99] sm:p-4"
                          >
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white sm:h-[4.5rem] sm:w-[4.5rem]">
                              <ProductImage
                                product={recommendedProduct}
                                sizes="72px"
                                className="h-full w-full"
                                imgClassName="object-contain p-1"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-flex items-center gap-1 rounded border border-gt-yellow/40 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wider text-gt-yellow">
                                <Sparkles className="h-3 w-3" />
                                Nuestra recomendación
                              </span>
                              <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-foreground">
                                {recommendedProduct.name}
                              </p>
                              <p className="mt-0.5 text-xs text-gt-text-secondary">
                                {ranked.find((r) => r.product.slug === recommendedProduct.slug)
                                  ?.why ?? "Encaja con tu uso y presupuesto"}
                              </p>
                              <p className="mt-1.5 font-mono text-base font-bold text-gt-yellow">
                                {formatMoney(recommendedProduct.price)}
                              </p>
                            </div>
                            <span className="hidden shrink-0 type-kicker text-gt-yellow sm:block">
                              Encajar
                              <ArrowRight className="mt-1 h-4 w-4" />
                            </span>
                          </button>
                        </div>
                      )}

                    {mode === "guided" && !selection[activeSlot] && (
                      <button
                        type="button"
                        data-stage-el
                        onClick={() => setShowAlternatives((v) => !v)}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 py-2 type-kicker text-gt-text-muted transition hover:text-gt-yellow"
                      >
                        Ver otras opciones
                        <ChevronDown
                          className={cn(
                            "h-3.5 w-3.5 transition-transform",
                            showAlternatives && "rotate-180"
                          )}
                        />
                      </button>
                    )}

                    {(mode === "expert" ||
                      showAlternatives ||
                      selection[activeSlot]) && (
                      <ul className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5">
                        {(mode === "expert" ? ranked : alternatives).map((item) => {
                          const selected = selection[activeSlot] === item.product.slug;
                          const chips =
                            mode === "expert"
                              ? expertSpecChips(item.product, activeSlot)
                              : [];
                          return (
                            <li key={item.product.slug} data-stage-el>
                              <button
                                type="button"
                                onClick={() => applyPart(item.product.slug)}
                                className={cn(
                                  "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-[border-color,background-color,box-shadow] duration-200 sm:p-3",
                                  selected
                                    ? "border-gt-yellow bg-gt-yellow/10 shadow-[0_0_20px_rgba(245,196,0,0.08)]"
                                    : "border-gt-border/80 bg-black/20 hover:border-gt-border-accent"
                                )}
                              >
                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white sm:h-16 sm:w-16">
                                  <ProductImage
                                    product={item.product}
                                    sizes="64px"
                                    className="h-full w-full"
                                    imgClassName="object-contain p-1"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="line-clamp-2 text-sm font-semibold text-foreground">
                                    {item.product.name}
                                  </span>
                                  {chips.length > 0 && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {chips.map((c) => (
                                        <span
                                          key={c}
                                          className="rounded border border-gt-border/80 px-1 py-0.5 font-mono text-[8px] uppercase tracking-wide text-gt-text-muted"
                                        >
                                          {c}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                  <p className="mt-0.5 line-clamp-2 text-xs text-gt-text-secondary">
                                    {item.why}
                                  </p>
                                  <p className="mt-1 font-mono text-sm font-bold text-gt-yellow">
                                    {formatMoney(item.product.price)}
                                  </p>
                                </div>
                                {selected && (
                                  <Check className="h-4 w-4 shrink-0 text-gt-yellow" />
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {mode === "expert" && !scenarioId && (
                      <p
                        data-stage-el
                        className="mt-2 text-xs text-gt-text-muted"
                      >
                        Opcional: elegí uso y presupuesto en Guiado para rankear mejor — acá tenés
                        acceso directo a todo el catálogo filtrado por compatibilidad.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
      </div>
    </div>
  );
}
