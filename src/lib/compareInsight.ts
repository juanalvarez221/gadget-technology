import type { Product } from "@/types/product";
import type { ProductFilterSpecs } from "@/types/filterSpecs";

export interface CompareContext {
  uso: string;
  presupuesto: string;
  prioridad: string;
}

const certaintyRank: Record<Product["certainty"], number> = {
  alto: 3,
  medio: 2,
  condicionado: 1,
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function contextScore(product: Product, context: CompareContext): number {
  const haystack = normalize(
    [context.uso, context.presupuesto, context.prioridad].join(" ")
  );
  const needle = normalize(
    [
      product.certaintyProfile,
      product.verdict,
      ...product.forWho,
      ...product.notForWho,
      product.variant,
    ].join(" ")
  );

  let score = certaintyRank[product.certainty] * 10;

  const signals = [
    "home office",
    "videollamada",
    "reunion",
    "zoom",
    "gaming",
    "streaming",
    "contenido",
    "4k",
    "oficina",
    "productividad",
    "presupuesto",
    "precio",
    "rendimiento",
    "portatil",
    "comercio",
    "pos",
  ];

  for (const signal of signals) {
    if (haystack.includes(signal) && needle.includes(signal)) {
      score += 6;
    }
  }

  if (haystack.includes("imagen") && needle.includes("4k")) score -= 4;
  if (haystack.includes("precio") || haystack.includes("presupuesto")) {
    score += Math.max(0, 8 - Math.round(product.price / 200000));
  }
  if (product.variant === "recommended") score += 4;

  return score;
}

export function pickBestForContext(
  products: Product[],
  context?: CompareContext | null
): Product | null {
  if (products.length === 0) return null;

  if (!context) {
    return [...products].sort(
      (a, b) =>
        certaintyRank[b.certainty] - certaintyRank[a.certainty] || a.price - b.price
    )[0];
  }

  return [...products].sort((a, b) => {
    const diff = contextScore(b, context) - contextScore(a, context);
    if (diff !== 0) return diff;
    return a.price - b.price;
  })[0];
}

export function pickBudgetOption(products: Product[]): Product | null {
  if (products.length === 0) return null;
  return [...products].sort((a, b) => a.price - b.price)[0];
}

const SPEC_LABELS: Partial<Record<keyof ProductFilterSpecs, string>> = {
  ramGb: "RAM",
  dedicatedGpu: "GPU dedicada",
  gpuFamily: "Familia gráfica",
  screenInches: "Pantalla",
  screenOled: "OLED",
  screenHz: "Refresco pantalla",
  resolution: "Resolución",
  refreshHz: "Refresco",
  componentType: "Tipo",
  vramGb: "VRAM",
  wattage: "Potencia",
  maxResolution: "Resolución máx.",
  hdr: "HDR",
  connection: "Conexión",
  hasMicrophone: "Micrófono",
  wireless: "Inalámbrico",
  rgb: "RGB",
  adjustableWeight: "Peso ajustable",
  paperWidthMm: "Ancho papel",
  interfaceType: "Interfaz",
};

function formatSpecValue(
  key: keyof ProductFilterSpecs,
  value: ProductFilterSpecs[keyof ProductFilterSpecs]
): string {
  if (value === undefined || value === null) return "—";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (key === "ramGb" || key === "vramGb") return `${value} GB`;
  if (key === "screenInches") return `${value}"`;
  if (key === "screenHz" || key === "refreshHz") return `${value} Hz`;
  if (key === "wattage") return `${value} W`;
  if (key === "paperWidthMm") return `${value} mm`;
  if (key === "gpuFamily") return String(value).replace(/-/g, " ").toUpperCase();
  if (key === "resolution" || key === "maxResolution") return String(value).toUpperCase();
  return String(value);
}

export interface CompareRow {
  id: string;
  label: string;
  values: Record<string, string>;
  differs: boolean;
  kind: "core" | "spec" | "fit";
}

export function buildCompareRows(products: Product[]): CompareRow[] {
  if (products.length === 0) return [];

  const core: CompareRow[] = [
    {
      id: "price",
      label: "Precio",
      values: Object.fromEntries(products.map((p) => [p.slug, String(p.price)])),
      differs: products.some((p) => p.price !== products[0].price),
      kind: "core",
    },
    {
      id: "certainty",
      label: "Certeza Gadget",
      values: Object.fromEntries(products.map((p) => [p.slug, p.certainty])),
      differs: products.some((p) => p.certainty !== products[0].certainty),
      kind: "core",
    },
    {
      id: "profile",
      label: "Perfil de uso",
      values: Object.fromEntries(products.map((p) => [p.slug, p.certaintyProfile])),
      differs: products.some((p) => p.certaintyProfile !== products[0].certaintyProfile),
      kind: "core",
    },
  ];

  const specKeys = Array.from(
    new Set(products.flatMap((p) => Object.keys(p.filterSpecs) as (keyof ProductFilterSpecs)[]))
  ).filter((key) => products.some((p) => p.filterSpecs[key] !== undefined));

  const specs: CompareRow[] = specKeys.map((key) => {
    const values = Object.fromEntries(
      products.map((p) => [p.slug, formatSpecValue(key, p.filterSpecs[key])])
    );
    const unique = new Set(Object.values(values));
    return {
      id: `spec-${key}`,
      label: SPEC_LABELS[key] ?? String(key),
      values,
      differs: unique.size > 1,
      kind: "spec" as const,
    };
  });

  const fitCandidates: CompareRow[] = [
    {
      id: "forWho",
      label: "Encaja si…",
      values: Object.fromEntries(products.map((p) => [p.slug, p.forWho.join(" · ")])),
      differs: true,
      kind: "fit",
    },
    {
      id: "notForWho",
      label: "No encaja si…",
      values: Object.fromEntries(products.map((p) => [p.slug, p.notForWho.join(" · ")])),
      differs: true,
      kind: "fit",
    },
  ];
  const fit = fitCandidates.filter((row) =>
    Object.values(row.values).some((v) => Boolean(v.trim()))
  );

  const ordered = [...core, ...specs, ...fit];
  const diffs = ordered.filter((r) => r.differs);
  const same = ordered.filter((r) => !r.differs);
  return [...diffs, ...same];
}
