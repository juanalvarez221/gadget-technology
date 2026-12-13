import type { CatalogScope } from "@/lib/catalogFilters";

export type CatalogLayout =
  | "overview"
  | "performance"
  | "cinematic"
  | "bench"
  | "signal"
  | "studio"
  | "precision"
  | "counter";

export type FilterChrome = "sidebar" | "rail" | "drawer-first";

export type GridPattern = "standard" | "wide" | "featured" | "dense" | "stack";

export interface CategoryExperience {
  scope: CatalogScope;
  kicker: string;
  headline: string;
  lead: string;
  insight: string;
  criteria: string[];
  filterTitle: string;
  filterLead: string;
  resultLabel: string;
  emptyTitle: string;
  emptyLead: string;
  layout: CatalogLayout;
  filterChrome: FilterChrome;
  grid: GridPattern;
  /** Classes for the hero surface atmosphere */
  heroTone: string;
}

export const CATEGORY_EXPERIENCES: Record<CatalogScope, CategoryExperience> = {
  all: {
    scope: "all",
    kicker: "Toda la vitrina",
    headline: "Lo que hay en stock. Ahora.",
    lead: "Portátiles, tablets y periféricos nuevos. Filtrá después, si hace falta. Las categorías están para recortar, no para obligarte a elegir un pasillo.",
    insight: "Mirá stock. Después afinás.",
    criteria: ["Sin ruta fija", "Presupuesto opcional", "Categoría si querés"],
    filterTitle: "Afinar búsqueda",
    filterLead: "Presupuesto, marca o búsqueda libre. Las specs finas viven dentro de cada categoría.",
    resultLabel: "Toda la vitrina",
    emptyTitle: "Nada encaja con ese corte",
    emptyLead: "Aflojá el presupuesto o la búsqueda, o escribinos y lo vemos juntos.",
    layout: "overview",
    filterChrome: "rail",
    grid: "standard",
    heroTone: "from-gt-yellow/[0.07] via-transparent to-transparent",
  },
  portatiles: {
    scope: "portatiles",
    kicker: "Estación móvil",
    headline: "Potencia que se mueve con vos.",
    lead: "Aquí el criterio es carga de trabajo: GPU dedicada, RAM y pantalla. La portabilidad viene después del rendimiento.",
    insight: "Rendimiento primero; portabilidad después.",
    criteria: ["GPU dedicada", "RAM útil", "Tamaño de panel"],
    filterTitle: "Perfil de equipo",
    filterLead: "RAM, gráfica y pantalla. Sin ruido de marketing.",
    resultLabel: "Equipos filtrados",
    emptyTitle: "Ningún portátil pasa ese corte",
    emptyLead: "Probá bajar RAM o GPU, o escribinos y armamos la corta juntos.",
    layout: "performance",
    filterChrome: "sidebar",
    grid: "featured",
    heroTone: "from-gt-yellow/[0.12] via-gt-yellow/[0.03] to-transparent",
  },
  tablets: {
    scope: "tablets",
    kicker: "Pantalla en la mano",
    headline: "Tablets con criterio de uso.",
    lead: "Estudio, notas, multimedia o trabajo ligero: acá priorizamos tamaño de pantalla y memoria, no la marca más cara.",
    insight: "Uso y tamaño de pantalla antes que la marca.",
    criteria: ["Pulgadas", "RAM", "Uso real"],
    filterTitle: "Perfil de tablet",
    filterLead: "Pantalla y memoria. El Inspector ayuda si dudás entre tablet y portátil.",
    resultLabel: "Tablets filtradas",
    emptyTitle: "Ninguna tablet pasa ese corte",
    emptyLead: "Probá otro tamaño o consultá al Inspector por alternativas.",
    layout: "cinematic",
    filterChrome: "rail",
    grid: "wide",
    heroTone: "from-gt-yellow/[0.09] via-transparent to-transparent",
  },
  monitores: {
    scope: "monitores",
    kicker: "Lienzo de imagen",
    headline: "Hz y resolución con criterio.",
    lead: "Sin GPU que los mueva, los hercios sobran. Acá priorizamos tamaño, panel y refresco según tu setup.",
    insight: "Comprá Hz si tu equipo puede moverlos.",
    criteria: ["Pulgadas", "Resolución", "Refresco"],
    filterTitle: "Señal de panel",
    filterLead: "Tamaño, resolución y tasa. OLED solo si el uso lo justifica.",
    resultLabel: "Paneles en vista",
    emptyTitle: "Ningún monitor encaja",
    emptyLead: "Probá otra resolución o tamaño, o consultá qué aguanta tu GPU.",
    layout: "cinematic",
    filterChrome: "rail",
    grid: "wide",
    heroTone: "from-white/[0.06] via-transparent to-gt-yellow/[0.04]",
  },
  componentes: {
    scope: "componentes",
    kicker: "Banco de upgrades",
    headline: "Piezas que suman margen real.",
    lead: "GPU o fuente: dos compras distintas. Compatible primero, wattage segundo, marketing nunca.",
    insight: "La fuente define más de lo que parece.",
    criteria: ["Tipo", "VRAM / W", "Familia GPU"],
    filterTitle: "Compatibilidad",
    filterLead: "Tipo de pieza, VRAM y potencia. Validá antes de cerrar.",
    resultLabel: "Piezas en banco",
    emptyTitle: "Sin piezas con ese perfil",
    emptyLead: "Revisá tipo de componente o wattage. Mejor preguntar que forzar.",
    layout: "bench",
    filterChrome: "sidebar",
    grid: "dense",
    heroTone: "from-gt-yellow/[0.08] via-gt-surface to-transparent",
  },
  webcams: {
    scope: "webcams",
    kicker: "Señal de cámara",
    headline: "Imagen limpia para reuniones y streams.",
    lead: "4K solo cuando el flujo lo paga. El resto del tiempo, Full HD bien iluminado gana.",
    insight: "4K solo cuando el uso lo paga.",
    criteria: ["Resolución máx.", "HDR", "Uso diario"],
    filterTitle: "Calidad de señal",
    filterLead: "Resolución y HDR. Sin filtros de influencer.",
    resultLabel: "Cámaras en frame",
    emptyTitle: "Ninguna cámara pasa el filtro",
    emptyLead: "Probá otra resolución, o escribinos qué tipo de reunión hacés.",
    layout: "signal",
    filterChrome: "rail",
    grid: "standard",
    heroTone: "from-gt-yellow/[0.06] via-transparent to-white/[0.03]",
  },
  audio: {
    scope: "audio",
    kicker: "Canal de audio",
    headline: "Micrófono antes que luces RGB.",
    lead: "Diademas para jugar, estudiar o atender. La conexión y el mic definen si sirve o molesta.",
    insight: "Micrófono antes que luces.",
    criteria: ["Conexión", "Micrófono", "Uso diario"],
    filterTitle: "Ruta de audio",
    filterLead: "Conexión y micrófono integrado. Criterio de uso, no de showroom.",
    resultLabel: "Diademas en estudio",
    emptyTitle: "Sin diademas con ese perfil",
    emptyLead: "Cambiá conexión o micrófono. Te ayudamos a elegir el correcto.",
    layout: "studio",
    filterChrome: "rail",
    grid: "stack",
    heroTone: "from-white/[0.05] via-gt-yellow/[0.04] to-transparent",
  },
  mouses: {
    scope: "mouses",
    kicker: "Control preciso",
    headline: "Productividad o gaming: dos compras.",
    lead: "Inalámbrico, peso y RGB no son el mismo producto. Acá filtramos por físico real.",
    insight: "No todo mouse con RGB es mejor para vos.",
    criteria: ["Inalámbrico", "Peso", "RGB"],
    filterTitle: "Perfil del periférico",
    filterLead: "Conectividad y características físicas. Sin mística gamer.",
    resultLabel: "Controles filtrados",
    emptyTitle: "Ningún mouse cumple",
    emptyLead: "Aflojá un filtro, o decinos si es para oficina o competir.",
    layout: "precision",
    filterChrome: "sidebar",
    grid: "dense",
    heroTone: "from-gt-yellow/[0.1] via-transparent to-transparent",
  },
  impresion: {
    scope: "impresion",
    kicker: "Mostrador POS",
    headline: "Impresión térmica de negocio.",
    lead: "Ancho de papel e interfaz. Esto no es doméstico: es ticket, comprobante y mostrador.",
    insight: "Es de negocio, no doméstica.",
    criteria: ["Ancho papel", "Interfaz", "Flujo comercial"],
    filterTitle: "Especificación POS",
    filterLead: "Formato térmico e interfaz de mostrador.",
    resultLabel: "Equipos de caja",
    emptyTitle: "Sin equipos POS con ese corte",
    emptyLead: "Revisá ancho o interfaz, o consultá por WhatsApp para tu punto de venta.",
    layout: "counter",
    filterChrome: "sidebar",
    grid: "stack",
    heroTone: "from-amber-500/[0.08] via-transparent to-gt-yellow/[0.05]",
  },
  teclados: {
    scope: "teclados",
    kicker: "Entrada de texto",
    headline: "Mecánico o membrana: dos ruidos distintos.",
    lead: "Combo de oficina, teclado solo o switch mecánico. La conexión y el layout mandan.",
    insight: "Mecánico hace ruido; membrana no.",
    criteria: ["Conexión", "Mecánico", "Combo"],
    filterTitle: "Perfil de teclado",
    filterLead: "Inalámbrico y RGB. El layout se confirma al cerrar.",
    resultLabel: "Teclados filtrados",
    emptyTitle: "Ningún teclado cumple",
    emptyLead: "Aflojá un filtro o buscá por marca.",
    layout: "precision",
    filterChrome: "sidebar",
    grid: "dense",
    heroTone: "from-gt-yellow/[0.08] via-transparent to-transparent",
  },
  energia: {
    scope: "energia",
    kicker: "Línea eléctrica",
    headline: "El VA tiene que cubrir la carga real.",
    lead: "Regulador, UPS o multitoma: tres productos distintos. No son planta eléctrica.",
    insight: "El VA tiene que cubrir la carga real.",
    criteria: ["VA / W", "UPS vs regulador", "Tomas"],
    filterTitle: "Protección",
    filterLead: "Potencia según PC + monitor, no según el deseo.",
    resultLabel: "Equipos de energía",
    emptyTitle: "Nada cubre ese corte",
    emptyLead: "Probá otra potencia o consultá la carga de tu puesto.",
    layout: "bench",
    filterChrome: "rail",
    grid: "dense",
    heroTone: "from-gt-yellow/[0.07] via-transparent to-transparent",
  },
  redes: {
    scope: "redes",
    kicker: "Enlace",
    headline: "El puerto que el equipo no trajo.",
    lead: "Ethernet, Wi-Fi o Bluetooth: confirmá USB-A vs USB-C y la versión.",
    insight: "Puerto y versión primero.",
    criteria: ["Interfaz", "Gigabit", "Wi-Fi / BT"],
    filterTitle: "Conectividad",
    filterLead: "Tipo de radio o cable. Sin milagros de señal.",
    resultLabel: "Adaptadores",
    emptyTitle: "Ningún adaptador encaja",
    emptyLead: "Probá otra interfaz o buscá por USB-C / USB-A.",
    layout: "signal",
    filterChrome: "rail",
    grid: "dense",
    heroTone: "from-white/[0.05] via-gt-yellow/[0.04] to-transparent",
  },
  accesorios: {
    scope: "accesorios",
    kicker: "Setup",
    headline: "Complementos, no el equipo.",
    lead: "Fundas, pads, bases. Medí pulgadas y conectores antes de pagar.",
    insight: "Medí pulgadas y conectores antes de comprar.",
    criteria: ["Pulgadas", "Uso", "Marca"],
    filterTitle: "Complemento",
    filterLead: "Marca y búsqueda. Las pulgadas van en el nombre.",
    resultLabel: "Accesorios",
    emptyTitle: "Nada encaja",
    emptyLead: "Aflojá la búsqueda o filtrá por marca.",
    layout: "overview",
    filterChrome: "rail",
    grid: "dense",
    heroTone: "from-gt-yellow/[0.06] via-transparent to-transparent",
  },
};

export function getCategoryExperience(scope: string): CategoryExperience {
  if (scope in CATEGORY_EXPERIENCES) {
    return CATEGORY_EXPERIENCES[scope as CatalogScope];
  }
  return CATEGORY_EXPERIENCES.all;
}
