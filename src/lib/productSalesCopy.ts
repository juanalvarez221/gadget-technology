import type { ProductFilterSpecs } from "@/types/filterSpecs";

export type Certainty = "alto" | "medio" | "condicionado";
export type UsageProfile = "gaming" | "office" | "creator" | "business" | "general";

export interface ProductLike {
  slug: string;
  name: string;
  brand: string;
  /** `string` para soportar categorías dinámicas (Postgres/CMS). ver Product en @/data/products. */
  category: string;
  condition?: "new" | "refurbished";
  price: number;
  usageProfile: UsageProfile;
  certainty: Certainty;
  certaintyProfile: string;
  verdict: string;
  forWho: string[];
  notForWho: string[];
  specsHighlight: string[];
  filterSpecs: ProductFilterSpecs;
  variant: "standard" | "recommended" | "anchor";
  image: string;
  gallery?: string[];
  combo?: { slug: string; note: string };
  compatibleWith?: { slug: string; reason: string }[];
}

const GPU_LABEL: Record<string, string> = {
  "nvidia-rtx": "NVIDIA GeForce RTX",
  "nvidia-gtx": "NVIDIA GeForce GTX",
  "intel-iris": "Intel Iris Xe",
  "amd-radeon": "AMD Radeon",
};

const RES_LABEL: Record<string, string> = {
  fhd: "Full HD 1080p",
  "1080p": "Full HD 1080p",
  qhd: "QHD 1440p",
  "1440p": "QHD 1440p",
  "4k": "4K UHD",
  ultrawide: "Ultrawide",
  "720p": "HD 720p",
};

const COMPONENT_LABEL: Record<string, string> = {
  gpu: "tarjeta gráfica",
  psu: "fuente de poder",
  storage: "almacenamiento NVMe/SSD",
  ram: "memoria RAM",
  motherboard: "placa base",
};

function cleanLegacySpec(spec: string): string {
  return spec
    .replace(/\s*\[VERIFICAR[^\]]*\]/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function chipFromSpecs(specs: ProductFilterSpecs, category: ProductLike["category"]): string[] {
  const chips: string[] = [];

  if (category === "portatiles" || category === "tablets") {
    if (specs.ramGb) chips.push(`RAM: ${specs.ramGb} GB`);
    if (category === "portatiles") {
      if (specs.dedicatedGpu === true) {
        chips.push(
          specs.gpuFamily ? `GPU: ${GPU_LABEL[specs.gpuFamily] ?? specs.gpuFamily}` : "GPU dedicada"
        );
      } else if (specs.dedicatedGpu === false) {
        chips.push("Gráficos: integrados");
      }
    }
    if (specs.screenInches) {
      const hz = specs.screenHz ? ` · ${specs.screenHz} Hz` : "";
      const oled = specs.screenOled ? " OLED" : " IPS/LED";
      chips.push(`Pantalla: ${specs.screenInches}"${oled}${hz}`);
    }
  }

  if (category === "monitores") {
    if (specs.screenInches) chips.push(`Diagonal: ${specs.screenInches}"`);
    if (specs.resolution) chips.push(`Resolución: ${RES_LABEL[specs.resolution] ?? specs.resolution}`);
    if (specs.refreshHz) chips.push(`Refresco: ${specs.refreshHz} Hz`);
    if (specs.screenOled) chips.push("Tecnología: OLED");
  }

  if (category === "componentes") {
    if (specs.componentType) {
      chips.push(`Tipo: ${COMPONENT_LABEL[specs.componentType] ?? specs.componentType}`);
    }
    if (specs.gpuFamily) chips.push(`Familia: ${GPU_LABEL[specs.gpuFamily] ?? specs.gpuFamily}`);
    if (specs.vramGb) chips.push(`Memoria de video: ${specs.vramGb} GB`);
    if (specs.wattage) chips.push(`Salida: ${specs.wattage} W`);
  }

  if (category === "webcams") {
    if (specs.maxResolution) {
      chips.push(`Captura: ${RES_LABEL[specs.maxResolution] ?? specs.maxResolution}`);
    }
    if (specs.hdr === true) chips.push("HDR: sí");
    if (specs.hdr === false) chips.push("HDR: no");
  }

  if (category === "audio") {
    if (specs.connection === "wireless") chips.push("Conexión: inalámbrica");
    else if (specs.connection === "wired") chips.push("Conexión: cableada");
    else if (specs.connection) chips.push(`Conexión: ${specs.connection}`);
    if (specs.hasMicrophone === true) chips.push("Micrófono: integrado");
  }

  if (category === "mouses") {
    if (specs.wireless === true) chips.push("Conectividad: inalámbrica");
    if (specs.wireless === false) chips.push("Conectividad: cableada");
    if (specs.rgb) chips.push("Iluminación: RGB");
    if (specs.adjustableWeight) chips.push("Peso: ajustable");
  }

  if (category === "impresion") {
    if (specs.paperWidthMm) chips.push(`Ancho de papel: ${specs.paperWidthMm} mm`);
    if (specs.interfaceType) chips.push(`Interfaz: ${String(specs.interfaceType).toUpperCase()}`);
  }

  return chips;
}

function mergeHighlights(product: ProductLike, generated: string[]): string[] {
  const legacy = product.specsHighlight.map(cleanLegacySpec).filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];

  const softKey = (item: string) =>
    item
      .toLowerCase()
      .replace(/^(ram|gpu|pantalla|gráficos|diagonal|resolución|refresco|tipo|familia|memoria de video|salida|captura|hdr|conexión|micrófono|conectividad|iluminación|peso|ancho de papel|interfaz)\s*:\s*/i, "")
      .replace(/[^a-z0-9áéíóúüñ]+/gi, "");

  for (const item of [...generated, ...legacy]) {
    const key = softKey(item);
    if (!key || seen.has(key)) continue;
    // evita chips redundantes tipo "RAM" vs "RAM: 16 GB"
    if ([...seen].some((k) => k.includes(key) || key.includes(k))) {
      if (item.includes(":")) {
        // preferir el detalle etiquetado
        const idx = out.findIndex((o) => softKey(o) === key || softKey(o).includes(key) || key.includes(softKey(o)));
        if (idx >= 0 && !out[idx].includes(":")) out[idx] = item;
      }
      continue;
    }
    seen.add(key);
    out.push(item);
    if (out.length >= 8) break;
  }
  return out;
}

function salesParagraph(product: ProductLike, chips: string[]): string {
  const techLine = chips.length
    ? chips.join(" · ")
    : product.specsHighlight.map(cleanLegacySpec).filter(Boolean).join(" · ");

  const profile = product.certaintyProfile
    ? `Perfil técnico: ${product.certaintyProfile}.`
    : "";

  const openers: Record<string, string> = {
    portatiles: `${product.name} de ${product.brand} entrega potencia portátil con componentes especificados para carga real de trabajo y entretenimiento de alto nivel.`,
    tablets: `${product.name} de ${product.brand} equilibra movilidad y pantalla para estudio, trabajo ligero o multimedia con criterio de uso real.`,
    monitores: `${product.name} de ${product.brand} prioriza nitidez, estabilidad de imagen y refresco preciso para un escritorio de alto rendimiento.`,
    componentes: `${product.name} de ${product.brand} está listo para integrar en tu build con especificación clara y margen de desempeño.`,
    webcams: `${product.name} de ${product.brand} ofrece captura limpia y listo-para-conectar en reuniones, clases o streaming.`,
    audio: `${product.name} de ${product.brand} equilibra claridad de voz, comodidad y control directo para sesiones largas.`,
    mouses: `${product.name} de ${product.brand} aporta precisión de sensor y ergonomía para control fino durante horas de uso.`,
    impresion: `${product.name} de ${product.brand} está orientada a operación comercial: tickets nítidos, interfaz clara y ritmo de mostrador.`,
  };

  const closers: Record<string, string> = {
    portatiles:
      "Stock disponible con despacho nacional. Comprá hoy y empezá a usar el equipo sin esperas de importación.",
    tablets:
      "Unidad lista para enviar. Ideal cuando necesitás pantalla grande sin cargar un portátil completo.",
    monitores:
      "Unidad lista para enviar. Montaje simple en escritorio o brazo VESA según el modelo.",
    componentes:
      "Disponible para retiro o envío. Documentación de conectores y potencia incluida en la ficha.",
    webcams:
      "Plug and play en la mayoría de laptops y PCs. En stock para entrega inmediata.",
    audio:
      "Listo para trabajar o jugar desde el primer uso. Inventario disponible.",
    mouses:
      "Precisión de fábrica, listo para tu setup. Envío inmediato según cobertura.",
    impresion:
      "Pensada para mostrador: rollo, interfaz y ritmo de venta. Stock listo.",
  };

  const refurbishedOpener = `${product.name} de ${product.brand} es un equipo reacondicionado en muy buen estado: revisado, listo para uso diario sin pagar precio de nuevo.`;
  const refurbishedCloser =
    "Condición verificada en tienda. Garantía y detalle del estado se confirman en la ficha y al cerrar el pedido.";

  const opener =
    product.condition === "refurbished"
      ? refurbishedOpener
      : (openers[product.category] ?? openers.portatiles);
  const closer =
    product.condition === "refurbished"
      ? refurbishedCloser
      : (closers[product.category] ?? closers.portatiles);

  const mid = [
    techLine ? `Especificación destacada: ${techLine}.` : "",
    profile,
  ]
    .filter(Boolean)
    .join(" ");

  return [opener, mid, closer].filter(Boolean).join("\n\n");
}

/**
 * Normaliza copy de venta y canónica specs de filtro.
 * Conserva forWho/notForWho para comparar; el PDP no los muestra.
 */
export function finalizeProductSales<T extends ProductLike>(product: T): T {
  const generatedChips = chipFromSpecs(product.filterSpecs, product.category);
  const specsHighlight = mergeHighlights(product, generatedChips);
  const filterSpecs = canonicalizeFilterSpecs(product.filterSpecs);
  const condition = product.condition ?? "new";

  return {
    ...product,
    condition,
    filterSpecs,
    specsHighlight,
    verdict: salesParagraph({ ...product, condition, filterSpecs }, specsHighlight),
    forWho: product.forWho ?? [],
    notForWho: product.notForWho ?? [],
  };
}

function canonicalizeFilterSpecs(specs: ProductFilterSpecs): ProductFilterSpecs {
  const next = { ...specs };

  if (next.resolution === "fhd") next.resolution = "1080p";
  if (next.resolution === "qhd") next.resolution = "1440p";

  // Audio: unificar cableado (usb / 3.5mm → wired)
  if (next.connection === "usb" || next.connection === "3.5mm") {
    next.connection = "wired";
  }

  return next;
}
