import type { Product } from "@/data/products";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";
import type { SpecFieldId } from "@/types/filterSpecs";

export type CatalogScope = "all" | Product["category"];

export type SpecFilterType = "select" | "boolean";

export interface SpecFilterField {
  id: SpecFieldId;
  label: string;
  priority: number;
  type: SpecFilterType;
  unit?: string;
}

export interface CategoryFilterConfig {
  scopeLabel: string;
  filterHint: string;
  specFields: SpecFilterField[];
}

const VALUE_LABELS: Partial<Record<SpecFieldId, Record<string, string>>> = {
  gpuFamily: {
    "nvidia-rtx": "NVIDIA RTX",
    "nvidia-gtx": "NVIDIA GTX",
    "intel-iris": "Intel Iris",
    "amd-radeon": "AMD Radeon",
  },
  resolution: {
    fhd: "Full HD (1080p)",
    "1080p": "Full HD (1080p)",
    qhd: "QHD (1440p)",
    "1440p": "QHD (1440p)",
    "4k": "4K UHD",
    ultrawide: "Ultrawide",
  },
  maxResolution: {
    "720p": "HD (720p)",
    "1080p": "Full HD (1080p)",
    "1440p": "QHD (1440p)",
    "4k": "4K",
  },
  componentType: {
    gpu: "Tarjeta de video",
    psu: "Fuente de poder",
    storage: "Almacenamiento",
    ram: "Memoria RAM",
    motherboard: "Board / motherboard",
  },
  connection: {
    wired: "Cableado",
    wireless: "Inalámbrico",
    "3.5mm": "Cableado (3.5 mm)",
    usb: "Cableado (USB)",
  },
  interfaceType: {
    usb: "USB",
    ethernet: "Ethernet",
  },
};

export const SPEC_FIELDS_BY_SCOPE: Record<CatalogScope, SpecFilterField[]> = {
  all: [],
  portatiles: [
    { id: "ramGb", label: "RAM", priority: 1, type: "select", unit: "GB" },
    { id: "dedicatedGpu", label: "GPU dedicada", priority: 2, type: "boolean" },
    { id: "gpuFamily", label: "Familia de gráfica", priority: 3, type: "select" },
    { id: "screenInches", label: "Tamaño de pantalla", priority: 4, type: "select", unit: '"' },
    { id: "screenOled", label: "Panel OLED", priority: 5, type: "boolean" },
    { id: "screenHz", label: "Refresco de pantalla", priority: 6, type: "select", unit: "Hz" },
  ],
  tablets: [
    { id: "screenInches", label: "Tamaño de pantalla", priority: 1, type: "select", unit: '"' },
    { id: "ramGb", label: "RAM", priority: 2, type: "select", unit: "GB" },
    { id: "resolution", label: "Resolución", priority: 3, type: "select" },
  ],
  monitores: [
    { id: "screenInches", label: "Tamaño", priority: 1, type: "select", unit: '"' },
    { id: "resolution", label: "Resolución", priority: 2, type: "select" },
    { id: "refreshHz", label: "Tasa de refresco", priority: 3, type: "select", unit: "Hz" },
    { id: "screenOled", label: "Panel OLED", priority: 4, type: "boolean" },
  ],
  componentes: [
    { id: "componentType", label: "Tipo de componente", priority: 1, type: "select" },
    { id: "gpuFamily", label: "Familia GPU", priority: 2, type: "select" },
    { id: "vramGb", label: "VRAM", priority: 3, type: "select", unit: "GB" },
    { id: "wattage", label: "Potencia", priority: 4, type: "select", unit: "W" },
  ],
  webcams: [
    { id: "maxResolution", label: "Resolución máxima", priority: 1, type: "select" },
    { id: "hdr", label: "HDR", priority: 2, type: "boolean" },
  ],
  audio: [
    { id: "connection", label: "Conexión", priority: 1, type: "select" },
    { id: "hasMicrophone", label: "Micrófono integrado", priority: 2, type: "boolean" },
  ],
  mouses: [
    { id: "wireless", label: "Inalámbrico", priority: 1, type: "boolean" },
    { id: "rgb", label: "Iluminación RGB", priority: 2, type: "boolean" },
    { id: "adjustableWeight", label: "Peso ajustable", priority: 3, type: "boolean" },
  ],
  impresion: [
    { id: "paperWidthMm", label: "Ancho de papel", priority: 1, type: "select", unit: "mm" },
    { id: "interfaceType", label: "Interfaz", priority: 2, type: "select" },
  ],
  teclados: [
    { id: "wireless", label: "Inalámbrico", priority: 1, type: "boolean" },
    { id: "rgb", label: "Iluminación RGB", priority: 2, type: "boolean" },
  ],
  energia: [
    { id: "wattage", label: "Potencia", priority: 1, type: "select", unit: "W" },
  ],
  redes: [
    { id: "connection", label: "Conexión", priority: 1, type: "select" },
    { id: "interfaceType", label: "Interfaz", priority: 2, type: "select" },
  ],
  accesorios: [],
};

export const CATEGORY_FILTER_CONFIG: Record<CatalogScope, CategoryFilterConfig> = {
  all: {
    scopeLabel: "Catálogo completo",
    filterHint: "Filtra por presupuesto y marca. Elige una categoría para specs técnicas.",
    specFields: [],
  },
  portatiles: {
    scopeLabel: "Portátiles",
    filterHint: "Specs de hardware. Para asesoría por uso, consultá al Inspector.",
    specFields: SPEC_FIELDS_BY_SCOPE.portatiles,
  },
  tablets: {
    scopeLabel: "Tablets",
    filterHint: "Tamaño de pantalla y memoria según estudio, trabajo o multimedia.",
    specFields: SPEC_FIELDS_BY_SCOPE.tablets,
  },
  monitores: {
    scopeLabel: "Monitores",
    filterHint: "Tamaño, resolución y panel. El refresco importa con GPU dedicada.",
    specFields: SPEC_FIELDS_BY_SCOPE.monitores,
  },
  componentes: {
    scopeLabel: "Componentes",
    filterHint: "GPU o fuente. Validá compatibilidad antes de cerrar.",
    specFields: SPEC_FIELDS_BY_SCOPE.componentes,
  },
  webcams: {
    scopeLabel: "Webcams",
    filterHint: "Resolución y HDR. 4K solo si tu flujo lo exige.",
    specFields: SPEC_FIELDS_BY_SCOPE.webcams,
  },
  audio: {
    scopeLabel: "Audio",
    filterHint: "Conexión y micrófono. Sin filtros de “gaming vs. oficina”.",
    specFields: SPEC_FIELDS_BY_SCOPE.audio,
  },
  mouses: {
    scopeLabel: "Mouses",
    filterHint: "Conectividad y características físicas del periférico.",
    specFields: SPEC_FIELDS_BY_SCOPE.mouses,
  },
  impresion: {
    scopeLabel: "Impresión POS",
    filterHint: "Formato térmico e interfaz. Equipos de mostrador.",
    specFields: SPEC_FIELDS_BY_SCOPE.impresion,
  },
  teclados: {
    scopeLabel: "Teclados",
    filterHint: "Conexión e iluminación. Confirmá layout al cerrar.",
    specFields: SPEC_FIELDS_BY_SCOPE.teclados,
  },
  energia: {
    scopeLabel: "Energía",
    filterHint: "VA / watts según la carga real del puesto.",
    specFields: SPEC_FIELDS_BY_SCOPE.energia,
  },
  redes: {
    scopeLabel: "Redes",
    filterHint: "Puerto y tipo de radio. Plug and play no es milagro de señal.",
    specFields: SPEC_FIELDS_BY_SCOPE.redes,
  },
  accesorios: {
    scopeLabel: "Accesorios",
    filterHint: "Complementos de setup. Filtrá por marca o búsqueda.",
    specFields: [],
  },
};

export function getFilterConfig(scope: string): CategoryFilterConfig {
  if (scope === "all" || !(scope in CATEGORY_FILTER_CONFIG)) {
    return CATEGORY_FILTER_CONFIG.all;
  }
  return CATEGORY_FILTER_CONFIG[scope as CatalogScope];
}

export function getSpecFieldsForScope(scope: string): SpecFilterField[] {
  return [...getFilterConfig(scope).specFields].sort((a, b) => a.priority - b.priority);
}

export function getProductsInScope(scope: string, catalog: Product[]): Product[] {
  if (scope === "all") return catalog;
  return catalog.filter((p) => belongsInStorefrontCategory(p, scope));
}

export function getBrandsForScope(scope: string, catalog: Product[]): string[] {
  return [...new Set(getProductsInScope(scope, catalog).map((p) => p.brand))].sort();
}

export function getBudgetCapForScope(scope: string, catalog: Product[]): number {
  const scoped = getProductsInScope(scope, catalog);
  const maxPrice = Math.max(...scoped.map((p) => p.price), 0);
  return Math.ceil(maxPrice / 100000) * 100000;
}

export function formatSpecValue(field: SpecFilterField, raw: string | number | boolean): string {
  const key = String(raw);
  const mapped = VALUE_LABELS[field.id]?.[key];
  if (mapped) return mapped;
  if (field.type === "boolean") return raw === true || key === "true" ? "Sí" : "No";
  if (field.unit) return `${key} ${field.unit}`;
  return key;
}

export function getSpecOptionsForField(
  scope: string,
  field: SpecFilterField,
  catalog: Product[]
): { value: string; label: string }[] {
  const scoped = getProductsInScope(scope, catalog);
  const values = new Set<string>();

  for (const product of scoped) {
    const raw = product.filterSpecs[field.id];
    if (raw !== undefined && raw !== null) {
      values.add(canonicalizeFilterOption(field.id, String(raw)));
    }
  }

  return [...values]
    .sort((a, b) => {
      const na = Number(a);
      const nb = Number(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return a.localeCompare(b, "es");
    })
    .map((value) => ({
      value,
      label: formatSpecValue(field, value),
    }));
}

function canonicalizeFilterOption(fieldId: SpecFieldId, raw: string): string {
  if (fieldId === "resolution") {
    if (raw === "fhd") return "1080p";
    if (raw === "qhd") return "1440p";
  }
  if (fieldId === "connection") {
    if (raw === "usb" || raw === "3.5mm") return "wired";
  }
  return raw;
}

export function matchesSpecFilter(
  product: Product,
  field: SpecFilterField,
  filterValue: string
): boolean {
  if (!filterValue) return true;
  const raw = product.filterSpecs[field.id];
  if (raw === undefined) return false;

  if (field.type === "boolean") {
    return String(raw) === filterValue;
  }

  const productValue = canonicalizeFilterOption(field.id, String(raw));
  const wanted = canonicalizeFilterOption(field.id, filterValue);
  return productValue === wanted;
}

export interface CatalogFilterState {
  category: string;
  brand: string;
  budgetMax: number;
  search: string;
  specs: Record<string, string>;
}

export function createDefaultFilters(
  category = "all",
  search = ""
): CatalogFilterState {
  return {
    category,
    brand: "",
    budgetMax: 0,
    search,
    specs: {},
  };
}

export function sanitizeFilters(
  filters: CatalogFilterState,
  scope: string,
  catalog: Product[]
): CatalogFilterState {
  const brands = getBrandsForScope(scope, catalog);
  const budgetCap = getBudgetCapForScope(scope, catalog);
  const fields = getSpecFieldsForScope(scope);

  const specs: Record<string, string> = {};
  for (const field of fields) {
    const value = filters.specs[field.id] ?? "";
    if (!value) continue;

    if (field.type === "boolean") {
      if (value === "true" || value === "false") specs[field.id] = value;
      continue;
    }

    const options = getSpecOptionsForField(scope, field, catalog);
    if (options.some((o) => o.value === value)) specs[field.id] = value;
  }

  const cleaned: CatalogFilterState = {
    category: scope,
    brand: brands.includes(filters.brand) ? filters.brand : "",
    budgetMax:
      filters.budgetMax > 0 && filters.budgetMax <= budgetCap ? filters.budgetMax : 0,
    search: filters.search,
    specs,
  };

  return cleaned;
}

export function filterProducts(
  filters: CatalogFilterState,
  catalog: Product[]
): Product[] {
  const scope = filters.category;
  const fields = getSpecFieldsForScope(scope);

  return catalog.filter((p) => {
    if (scope !== "all" && !belongsInStorefrontCategory(p, scope)) return false;
    if (filters.brand && p.brand !== filters.brand) return false;
    if (filters.budgetMax > 0 && p.price > filters.budgetMax) return false;

    for (const field of fields) {
      const value = filters.specs[field.id];
      if (value && !matchesSpecFilter(p, field, value)) return false;
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      const haystack = [
        p.name,
        p.brand,
        p.category,
        ...p.specsHighlight,
        ...Object.entries(p.filterSpecs).map(([k, v]) => `${k} ${v}`),
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function buildFilterSummary(filters: CatalogFilterState): string {
  const parts: string[] = [];
  const config = getFilterConfig(filters.category);
  const fields = getSpecFieldsForScope(filters.category);

  if (filters.category !== "all") parts.push(config.scopeLabel);
  if (filters.budgetMax > 0) parts.push(`hasta $${filters.budgetMax.toLocaleString("es-CO")}`);

  for (const field of fields) {
    const value = filters.specs[field.id];
    if (!value) continue;
    parts.push(`${field.label}: ${formatSpecValue(field, value === "true" ? true : value === "false" ? false : value)}`);
  }

  if (filters.brand) parts.push(`marca: ${filters.brand}`);
  if (filters.search) parts.push(`búsqueda: “${filters.search}”`);

  return parts.length > 0 ? parts.join(" · ") : "sin filtros activos";
}

export function countActiveSpecFilters(filters: CatalogFilterState): number {
  return Object.values(filters.specs).filter(Boolean).length;
}
