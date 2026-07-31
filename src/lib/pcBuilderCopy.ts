import type { Product } from "@/data/products";
import {
  PC_BUDGET_TIERS,
  PC_BUILD_SCENARIOS,
  PC_BUILD_SLOTS,
  type PcBudgetTier,
  type PcBuildMode,
  type PcBuildSlot,
} from "@/data/pcBuilder";

function isDdr5Board(p: Product) {
  const blob = `${p.name} ${p.specsHighlight.join(" ")}`.toLowerCase();
  return blob.includes("ddr5") || blob.includes("b650");
}

function isDdr4Board(p: Product) {
  const blob = `${p.name} ${p.specsHighlight.join(" ")}`.toLowerCase();
  return blob.includes("ddr4") || blob.includes("b760");
}

export type GuidedPhase = "welcome" | "use" | "budget" | "assemble" | "complete";

export function slotLabel(mode: PcBuildMode, slot: PcBuildSlot) {
  const meta = PC_BUILD_SLOTS.find((s) => s.id === slot)!;
  if (mode === "guided") return meta.plainLabel;
  return meta.expertLabel;
}

export function slotTitle(mode: PcBuildMode, slot: PcBuildSlot) {
  const meta = PC_BUILD_SLOTS.find((s) => s.id === slot)!;
  return mode === "guided" ? meta.label : meta.expertLabel;
}

export function slotTip(mode: PcBuildMode, slot: PcBuildSlot) {
  const meta = PC_BUILD_SLOTS.find((s) => s.id === slot)!;
  return mode === "guided" ? meta.tipGuided : meta.tipExpert;
}

export function scenarioCard(mode: PcBuildMode, id: string) {
  const s = PC_BUILD_SCENARIOS.find((x) => x.id === id)!;
  return {
    label: s.label,
    blurb: mode === "guided" ? s.blurbGuided : s.blurbExpert,
    emoji: s.emoji,
  };
}

export function budgetCard(mode: PcBuildMode, id: PcBudgetTier) {
  const t = PC_BUDGET_TIERS.find((x) => x.id === id)!;
  return {
    label: t.label,
    blurb: mode === "guided" ? t.blurbGuided : t.blurbExpert,
  };
}

export function extrasNote(mode: PcBuildMode) {
  return mode === "guided"
    ? "Faltan procesador, gabinete y ventiladores — los elegimos contigo según lo que ya armaste."
    : "CPU, chasis y cooling no están en este simulador: dependen de socket, clearances y TDP.";
}

export function coachMessage(
  mode: PcBuildMode,
  phase: GuidedPhase,
  ctx: {
    slot?: PcBuildSlot;
    scenarioId?: string | null;
    filled?: number;
    total?: number;
  }
): { headline: string; body: string } {
  if (mode === "expert") {
    if (phase === "assemble" && ctx.slot) {
      const meta = PC_BUILD_SLOTS.find((s) => s.id === ctx.slot)!;
      return {
        headline: meta.expertLabel,
        body: meta.tipExpert,
      };
    }
    return {
      headline: "Modo experto",
      body: "Seleccioná por slot. Filtramos DDR4/DDR5 y headroom de PSU automáticamente.",
    };
  }

  switch (phase) {
    case "welcome":
      return {
        headline: "Armá tu PC sin saber de piezas",
        body: "Te guiamos paso a paso. Vos solo decís para qué la querés y cuánto querés invertir.",
      };
    case "use":
      return {
        headline: "¿Qué vas a hacer con ella?",
        body: "No hay respuesta incorrecta. Elegí lo que más se parece a tu día a día.",
      };
    case "budget":
      return {
        headline: "¿Cuánto querés invertir?",
        body: "Son rangos orientativos en componentes. Después sumamos CPU y gabinete.",
      };
    case "assemble": {
      const slot = ctx.slot ?? "motherboard";
      const meta = PC_BUILD_SLOTS.find((s) => s.id === slot)!;
      const scenario = PC_BUILD_SCENARIOS.find((s) => s.id === ctx.scenarioId);
      const scenarioHint = scenario
        ? ` Para ${scenario.label.toLowerCase()}, esta pieza marca la diferencia.`
        : "";
      return {
        headline: `Paso ${meta.order + 1} · ${meta.plainLabel}`,
        body: meta.tipGuided + scenarioHint,
      };
    }
    case "complete":
      return {
        headline: "¡Listo! Tu kit encaja",
        body: `Llevás ${ctx.filled ?? 5} piezas por ${ctx.total ? "un total de componentes seleccionados" : "tu presupuesto"}. Agregá al carrito o pedinos CPU y gabinete.`,
      };
    default:
      return { headline: "Armá tu PC", body: "Seguí los pasos." };
  }
}

export function partWhy(
  mode: PcBuildMode,
  slot: PcBuildSlot,
  product: Product,
  scenarioId: string | null
): string {
  const scenario = PC_BUILD_SCENARIOS.find((s) => s.id === scenarioId);

  if (mode === "expert") {
    if (slot === "gpu") {
      const vram = product.filterSpecs.vramGb;
      const family = product.filterSpecs.gpuFamily ?? "dGPU";
      return vram
        ? `${family} · ${vram} GB VRAM · perfil ${product.usageProfile}`
        : product.specsHighlight[0] ?? product.verdict.slice(0, 80);
    }
    if (slot === "ram") {
      const ddr = product.name.toLowerCase().includes("ddr5") ? "DDR5" : "DDR4";
      return `${ddr} · ${product.specsHighlight[0] ?? product.name}`;
    }
    if (slot === "storage") {
      return product.specsHighlight[0] ?? "NVMe PCIe";
    }
    if (slot === "psu") {
      const w = product.filterSpecs.wattage;
      return w ? `${w}W · 80+ · headroom para GPU seleccionada` : "PSU ATX";
    }
    if (slot === "motherboard") {
      if (isDdr5Board(product)) return "Chipset AM5 · DDR5 · plataforma Ryzen 7000";
      if (isDdr4Board(product)) return "Chipset B760 · DDR4 · plataforma Intel 12–14th";
      return product.specsHighlight[0] ?? "mATX";
    }
    return product.specsHighlight[0] ?? product.verdict.slice(0, 72);
  }

  // Guided — lenguaje humano
  if (slot === "gpu") {
    const vram = product.filterSpecs.vramGb;
    if (scenario?.id === "play") {
      return vram && vram >= 8
        ? "Juegos se ven fluidos y con buenos gráficos"
        : "Para empezar a jugar sin gastar de más";
    }
    if (scenario?.id === "create") return "Videos y diseño se exportan más rápido";
    if (scenario?.id === "work") return "Pantallas extras y apps de oficina sin tirones";
    if (scenario?.id === "study") return "Clases online, PDFs y muchas pestañas a la vez";
    return "Lo que hace que se vea todo en pantalla";
  }
  if (slot === "ram") {
    return product.name.includes("32")
      ? "Podés tener muchas apps abiertas sin que se trabe"
      : "Alcanza para el día a día con holgura";
  }
  if (slot === "storage") {
    return product.name.toLowerCase().includes("990")
      ? "Arranca Windows y programas casi al instante"
      : "Mucho espacio y carga rápida";
  }
  if (slot === "psu") {
    const w = product.filterSpecs.wattage;
    return w
      ? `Le da energía estable a todo — sobran ${w}W`
      : "La electricidad que alimenta cada pieza";
  }
  if (slot === "motherboard") {
    return isDdr5Board(product)
      ? "La placa donde van todas las piezas (tecnología reciente)"
      : "La placa donde encajan CPU, RAM y más (muy usada hoy)";
  }
  return "Encaja con lo que ya elegiste";
}

export function compatibilityNoteText(
  mode: PcBuildMode,
  key: "ddr-match" | "ddr-mismatch" | "psu-ok" | "psu-tight",
  watts?: number
): string {
  if (mode === "expert") {
    switch (key) {
      case "ddr-match":
        return "Memoria y placa base comparten generación DDR.";
      case "ddr-mismatch":
        return "Conflicto DDR: la RAM no es compatible con el socket de la board.";
      case "psu-ok":
        return "PSU con headroom adecuado para la TGP de la GPU.";
      case "psu-tight":
        return `PSU subdimensionada: se recomiendan ≥${watts}W para esta GPU.`;
    }
  }
  switch (key) {
    case "ddr-match":
      return "Memoria y placa van de la mano ✓";
    case "ddr-mismatch":
      return "Esta memoria no encaja con la placa — elegí otra";
    case "psu-ok":
      return "La fuente tiene margen para la tarjeta gráfica ✓";
    case "psu-tight":
      return "La fuente queda justa — mejor una con más potencia";
  }
  return "";
}

export function expertSpecChips(product: Product, slot: PcBuildSlot): string[] {
  const chips: string[] = [];
  if (slot === "gpu") {
    if (product.filterSpecs.vramGb) chips.push(`${product.filterSpecs.vramGb} GB VRAM`);
    if (product.filterSpecs.gpuFamily) chips.push(product.filterSpecs.gpuFamily);
  }
  if (slot === "ram") {
    if (product.name.toLowerCase().includes("ddr5")) chips.push("DDR5");
    else if (product.name.toLowerCase().includes("ddr4")) chips.push("DDR4");
    const m = product.name.match(/(\d+)GB/i);
    if (m) chips.push(`${m[1]} GB`);
  }
  if (slot === "psu" && product.filterSpecs.wattage) {
    chips.push(`${product.filterSpecs.wattage}W`);
  }
  if (slot === "motherboard") {
    if (isDdr5Board(product)) chips.push("AM5 · DDR5");
    else if (isDdr4Board(product)) chips.push("LGA1700 · DDR4");
  }
  if (slot === "storage") {
    chips.push("NVMe");
  }
  if (product.certainty === "alto") chips.push("stock verificado");
  return chips.slice(0, 3);
}

export function guidedStepLabel(phase: GuidedPhase): string {
  const map: Record<GuidedPhase, string> = {
    welcome: "Inicio",
    use: "Uso",
    budget: "Presupuesto",
    assemble: "Piezas",
    complete: "Listo",
  };
  return map[phase];
}
