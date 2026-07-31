/**
 * Motor de armado PC — rankea componentes del catálogo sin hardcodear SKUs en UI.
 * Compatibilidad: board↔RAM (DDR), GPU↔fuente (watts).
 * Callers MUST pass a catalog list (no seed default) to keep the client bundle light.
 */
import type { Product, UsageProfile } from "@/data/products";
import {
  PC_BUDGET_TIERS,
  PC_BUILD_SCENARIOS,
  PC_BUILD_SLOTS,
  type PcBudgetTier,
  type PcBuildMode,
  type PcBuildSlot,
} from "@/data/pcBuilder";
import { partWhy, compatibilityNoteText } from "@/lib/pcBuilderCopy";

export type BuildSelection = Partial<Record<PcBuildSlot, string>>;

export interface RankedPart {
  product: Product;
  score: number;
  why: string;
  badge?: "recomendada" | "ajuste" | "tope";
}

function catalog(list: Product[]) {
  return list.filter((p) => p.category === "componentes");
}

export function partsForSlot(slot: PcBuildSlot, list: Product[]): Product[] {
  return catalog(list).filter((p) => p.filterSpecs.componentType === slot);
}

function isDdr5Board(p: Product) {
  const blob = `${p.name} ${p.specsHighlight.join(" ")}`.toLowerCase();
  return blob.includes("ddr5") || blob.includes("b650");
}

function isDdr5Ram(p: Product) {
  return p.name.toLowerCase().includes("ddr5");
}

function isDdr4Board(p: Product) {
  const blob = `${p.name} ${p.specsHighlight.join(" ")}`.toLowerCase();
  return blob.includes("ddr4") || blob.includes("b760");
}

function isDdr4Ram(p: Product) {
  return p.name.toLowerCase().includes("ddr4");
}

export { isDdr4Board, isDdr5Board, isDdr4Ram, isDdr5Ram };

/** Watts mínimos sugeridos según VRAM / familia aproximada */
export function recommendedPsuWatts(gpu: Product | undefined): number {
  if (!gpu) return 550;
  const vram = gpu.filterSpecs.vramGb ?? 0;
  const name = gpu.name.toLowerCase();
  if (vram >= 12 || name.includes("4070") || name.includes("4080") || name.includes("4090")) {
    return 750;
  }
  if (vram >= 8 || name.includes("4060") || name.includes("3060") || name.includes("3070")) {
    return 650;
  }
  return 550;
}

export function ramCompatibleWithBoard(
  board: Product | undefined,
  ram: Product
): boolean {
  if (!board) return true;
  if (isDdr5Board(board)) return isDdr5Ram(ram);
  if (isDdr4Board(board)) return isDdr4Ram(ram);
  return true;
}

export function psuCoversGpu(gpu: Product | undefined, psu: Product): boolean {
  const need = recommendedPsuWatts(gpu);
  const have = psu.filterSpecs.wattage ?? 0;
  return have >= need;
}

function profileBoost(product: Product, profiles: UsageProfile[]): number {
  if (profiles.includes(product.usageProfile)) return 28;
  if (product.usageProfile === "general") return 10;
  return 0;
}

function priceFit(price: number, cap: number, slotShare: number): number {
  const target = cap * slotShare;
  if (price <= target * 1.05) return 22;
  if (price <= target * 1.35) return 10;
  if (price <= cap * 0.55) return 4;
  return -12;
}

const SLOT_BUDGET_SHARE: Record<PcBuildSlot, number> = {
  gpu: 0.42,
  motherboard: 0.18,
  ram: 0.12,
  storage: 0.1,
  psu: 0.12,
};

function whyFor(
  slot: PcBuildSlot,
  product: Product,
  scenarioId: string | null,
  mode: PcBuildMode = "guided"
): string {
  return partWhy(mode, slot, product, scenarioId);
}

export function rankPartsForSlot(opts: {
  slot: PcBuildSlot;
  scenarioId: string | null;
  budgetTier: PcBudgetTier | null;
  selection: BuildSelection;
  mode?: PcBuildMode;
  catalog: Product[];
  limit?: number;
}): RankedPart[] {
  const mode = opts.mode ?? "guided";
  const list = opts.catalog;
  const scenario = PC_BUILD_SCENARIOS.find((s) => s.id === opts.scenarioId);
  const tier = PC_BUDGET_TIERS.find((t) => t.id === opts.budgetTier);
  const cap = tier?.cap ?? 5_000_000;
  const profiles = scenario?.profiles ?? (["general"] as UsageProfile[]);
  const board = opts.selection.motherboard
    ? list.find((p) => p.slug === opts.selection.motherboard)
    : undefined;
  const gpu = opts.selection.gpu
    ? list.find((p) => p.slug === opts.selection.gpu)
    : undefined;

  const candidates = partsForSlot(opts.slot, list).filter((p) => {
    if (opts.slot === "ram" && board && !ramCompatibleWithBoard(board, p)) {
      return false;
    }
    if (opts.slot === "psu" && gpu && !psuCoversGpu(gpu, p)) {
      return false;
    }
    return true;
  });

  const ranked = candidates
    .map((product) => {
      let score = 20 + profileBoost(product, profiles);
      score += priceFit(product.price, cap, SLOT_BUDGET_SHARE[opts.slot]);

      if (opts.slot === "gpu" && scenario) {
        score += (product.filterSpecs.vramGb ?? 4) * 4 * scenario.gpuWeight;
      }
      if (opts.slot === "psu") {
        const need = recommendedPsuWatts(gpu);
        const have = product.filterSpecs.wattage ?? 0;
        const headroom = have - need;
        if (headroom >= 100) score += 18;
        else if (headroom >= 0) score += 12;
        else score -= 40;
      }
      if (product.variant === "recommended") score += 8;
      if (product.variant === "anchor") score += 4;

      let badge: RankedPart["badge"];
      if (product.variant === "recommended") badge = "recomendada";
      else if (tier?.id === "performance" && product.price > cap * 0.2) badge = "tope";
      else if (tier?.id === "essential") badge = "ajuste";

      return {
        product,
        score,
        why: whyFor(opts.slot, product, opts.scenarioId, mode),
        badge,
      };
    })
    .sort((a, b) => b.score - a.score);

  return ranked.slice(0, opts.limit ?? 6);
}

/** Arma un kit completo a partir de uso + presupuesto */
export function suggestFullBuild(opts: {
  scenarioId: string;
  budgetTier: PcBudgetTier;
  catalog: Product[];
}): BuildSelection {
  const selection: BuildSelection = {};
  const order: PcBuildSlot[] = ["motherboard", "gpu", "ram", "storage", "psu"];

  for (const slot of order) {
    const ranked = rankPartsForSlot({
      slot,
      scenarioId: opts.scenarioId,
      budgetTier: opts.budgetTier,
      selection,
      catalog: opts.catalog,
      limit: 1,
    });
    if (ranked[0]) selection[slot] = ranked[0].product.slug;
  }
  return selection;
}

export function getBuildProducts(
  selection: BuildSelection,
  list: Product[]
): Product[] {
  return PC_BUILD_SLOTS.map((s) => selection[s.id])
    .filter(Boolean)
    .map((slug) => list.find((p) => p.slug === slug))
    .filter(Boolean) as Product[];
}

export function buildTotal(selection: BuildSelection, list: Product[]) {
  return getBuildProducts(selection, list).reduce((sum, p) => sum + p.price, 0);
}

export function buildCompatibilityNotes(
  selection: BuildSelection,
  list: Product[],
  mode: PcBuildMode = "guided"
): string[] {
  const notes: string[] = [];
  const board = selection.motherboard
    ? list.find((p) => p.slug === selection.motherboard)
    : undefined;
  const ram = selection.ram ? list.find((p) => p.slug === selection.ram) : undefined;
  const gpu = selection.gpu ? list.find((p) => p.slug === selection.gpu) : undefined;
  const psu = selection.psu ? list.find((p) => p.slug === selection.psu) : undefined;

  if (board && ram && !ramCompatibleWithBoard(board, ram)) {
    notes.push(compatibilityNoteText(mode, "ddr-mismatch"));
  }
  if (gpu && psu && !psuCoversGpu(gpu, psu)) {
    notes.push(
      compatibilityNoteText(mode, "psu-tight", recommendedPsuWatts(gpu))
    );
  }
  if (board && ram && ramCompatibleWithBoard(board, ram)) {
    notes.push(
      compatibilityNoteText(
        mode,
        "ddr-match",
        isDdr5Board(board) ? undefined : undefined
      )
    );
  }
  if (gpu && psu && psuCoversGpu(gpu, psu)) {
    notes.push(compatibilityNoteText(mode, "psu-ok"));
  }
  return notes;
}

export function filledSlotsCount(selection: BuildSelection) {
  return PC_BUILD_SLOTS.filter((s) => Boolean(selection[s.id])).length;
}
