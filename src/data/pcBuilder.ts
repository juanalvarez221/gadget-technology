import type { UsageProfile } from "@/data/products";

/** Slots del armado con inventario real en catálogo */
export type PcBuildSlot = "motherboard" | "gpu" | "ram" | "storage" | "psu";

export type PcBuildMode = "guided" | "expert";

export type PcBudgetTier = "essential" | "balanced" | "performance";

export interface PcBuildScenario {
  id: string;
  label: string;
  emoji: string;
  blurbGuided: string;
  blurbExpert: string;
  profiles: UsageProfile[];
  gpuWeight: number;
}

export interface PcBuildSlotMeta {
  id: PcBuildSlot;
  /** Nombre corto guiado */
  label: string;
  /** Nombre técnico experto */
  expertLabel: string;
  plainLabel: string;
  tipGuided: string;
  tipExpert: string;
  order: number;
}

export const PC_BUILD_SCENARIOS: PcBuildScenario[] = [
  {
    id: "play",
    label: "Jugar",
    emoji: "🎮",
    blurbGuided: "Videojuegos, Steam, consolas en pantalla",
    blurbExpert: "Gaming 1080p–1440p · eSports · AAA",
    profiles: ["gaming"],
    gpuWeight: 1,
  },
  {
    id: "create",
    label: "Crear",
    emoji: "🎬",
    blurbGuided: "Editar video, fotos o diseño",
    blurbExpert: "Creator · timeline · render GPU-accelerated",
    profiles: ["creator", "gaming"],
    gpuWeight: 0.85,
  },
  {
    id: "work",
    label: "Trabajar",
    emoji: "💼",
    blurbGuided: "Office, Excel, reuniones por Zoom",
    blurbExpert: "Productividad · multi-monitor · bajo ruido",
    profiles: ["office", "business", "general"],
    gpuWeight: 0.35,
  },
  {
    id: "study",
    label: "Estudiar",
    emoji: "📚",
    blurbGuided: "Clases, tareas, muchas pestañas abiertas",
    blurbExpert: "Multitarea · iGPU/dGPU entry · RAM priority",
    profiles: ["general", "office"],
    gpuWeight: 0.45,
  },
];

export const PC_BUDGET_TIERS: {
  id: PcBudgetTier;
  label: string;
  blurbGuided: string;
  blurbExpert: string;
  cap: number;
}[] = [
  {
    id: "essential",
    label: "Esencial",
    blurbGuided: "Lo necesario para arrancar bien",
    blurbExpert: "Entry tier · cost-per-frame optimizado",
    cap: 2_800_000,
  },
  {
    id: "balanced",
    label: "Equilibrado",
    blurbGuided: "El punto medio — lo que más eligen",
    blurbExpert: "Mid-range sweet spot · headroom 2–3 años",
    cap: 4_200_000,
  },
  {
    id: "performance",
    label: "Potente",
    blurbGuided: "Para exigir más y durar más años",
    blurbExpert: "High-end components · TGP headroom · DDR5",
    cap: 6_500_000,
  },
];

export const PC_BUILD_SLOTS: PcBuildSlotMeta[] = [
  {
    id: "motherboard",
    label: "La base",
    expertLabel: "Placa base",
    plainLabel: "Donde todo se conecta",
    tipGuided:
      "Es como el piso de la casa: ahí van enchufadas las demás piezas. Elegila primero.",
    tipExpert:
      "Define socket, chipset y generación de memoria (DDR4/DDR5). Orden lógico: board → RAM → GPU → PSU.",
    order: 0,
  },
  {
    id: "gpu",
    label: "Los gráficos",
    expertLabel: "GPU / Tarjeta gráfica",
    plainLabel: "Lo que ves en pantalla",
    tipGuided:
      "Es la pieza que hace que los juegos se vean bien y los videos se editen más rápido.",
    tipExpert:
      "dGPU · VRAM y TGP determinan resolución/FPS. Filtra fuentes según headroom ≥ TGP + CPU.",
    order: 1,
  },
  {
    id: "ram",
    label: "La memoria",
    expertLabel: "RAM",
    plainLabel: "Multitarea sin trabarse",
    tipGuided:
      "Cuanta más memoria, más programas podés tener abiertos a la vez sin que se congele.",
    tipExpert:
      "Capacidad (16/32 GB) y generación DDR deben coincidir con la placa base.",
    order: 2,
  },
  {
    id: "storage",
    label: "El disco",
    expertLabel: "Almacenamiento NVMe",
    plainLabel: "Velocidad al encender",
    tipGuided:
      "Guarda Windows, juegos y archivos. Un disco rápido hace que todo abra en segundos.",
    tipExpert: "NVMe PCIe · IOPS y capacidad 1 TB+ recomendado para OS + juegos.",
    order: 3,
  },
  {
    id: "psu",
    label: "La energía",
    expertLabel: "Fuente de poder (PSU)",
    plainLabel: "Electricidad estable",
    tipGuided:
      "Le da luz a todo el PC. Tiene que ser suficientemente potente para la tarjeta gráfica.",
    tipExpert:
      "Certificación 80+ · wattage real ≥ GPU TGP + CPU + 20% headroom.",
    order: 4,
  },
];

/** @deprecated use extrasNote from pcBuilderCopy */
export const PC_BUILD_EXTRAS_NOTE =
  "CPU, gabinete y refrigeración los cerramos con vos — dependen de la board y el espacio.";
