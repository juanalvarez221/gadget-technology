// Catálogo real de Gadget Technology — 12 SKUs confirmados en gadgettechnology.com.co
// Precios: inventados con criterio de mercado colombiano (el sitio origen no expone precios).
// Specs técnicas marcadas [VERIFICAR]: confirmar variante exacta contra ficha del proveedor
// antes de publicar — no se tomaron del sitio, para no exponer datos técnicos no confirmados.

export type Certainty = "alto" | "medio" | "condicionado";

export interface Product {
  slug: string;
  name: string;
  brand: string;
  category:
    | "portatiles"
    | "monitores"
    | "componentes"
    | "webcams"
    | "audio"
    | "mouses"
    | "impresion";
  price: number; // COP
  certainty: Certainty;
  certaintyProfile: string; // perfil de uso al que aplica la certeza
  verdict: string; // voz de Gadget, primera persona, 1-2 frases
  forWho: string[];
  notForWho: string[];
  combo?: { slug: string; note: string };
  specsHighlight: string[]; // [VERIFICAR] antes de publicar
  variant: "standard" | "recommended" | "anchor";
}

export const products: Product[] = [
  {
    slug: "acer-predator-helios-300",
    name: "Portátil ACER Predator Helios 300 PH317-54-70ED",
    brand: "Acer",
    category: "portatiles",
    price: 6499900,
    certainty: "alto",
    certaintyProfile: "gaming 1080p/1440p exigente",
    verdict:
      "Si vas a jugar en serio y no te importa el peso, este es el tope del catálogo. No lo recomiendo para llevar a la universidad todos los días.",
    forWho: ["Gamers que priorizan rendimiento", "Streaming/edición liviana"],
    notForWho: ["Estudiantes que buscan portabilidad", "Home office básico"],
    combo: {
      slug: "lg-ultragear-32gn650",
      note: "Aprovechás el GPU con 165Hz reales. Sin este monitor, el Helios no muestra lo que puede.",
    },
    specsHighlight: [
      'Pantalla 17.3" [VERIFICAR Hz]',
      "GPU dedicada [VERIFICAR modelo]",
      "RAM [VERIFICAR]",
    ],
    variant: "anchor",
  },
  {
    slug: "lg-ultragear-32gn650",
    name: "Monitor Gaming LG UltraGear 32GN650",
    brand: "LG",
    category: "monitores",
    price: 1399900,
    certainty: "alto",
    certaintyProfile: "gaming 1440p con GPU dedicada",
    verdict:
      "Buen salto de resolución y refresco si ya tenés una GPU que lo justifique. Sin GPU dedicada, es gasto adelantado.",
    forWho: ["Gamers con GPU dedicada", "Setup dual con portátil gamer"],
    notForWho: ["PC de oficina sin GPU dedicada"],
    specsHighlight: ['32" QHD [VERIFICAR]', "Alta tasa de refresco [VERIFICAR Hz]"],
    variant: "recommended",
  },
  {
    slug: "msi-gtx-1650",
    name: "Tarjeta de Video MSI GeForce GTX 1650",
    brand: "MSI",
    category: "componentes",
    price: 899900,
    certainty: "medio",
    certaintyProfile: "upgrade condicionado de PC de oficina",
    verdict:
      "Sirve para darle vida a un PC de oficina en juegos casuales. No esperes 4K ni títulos nuevos en ultra.",
    forWho: ["Upgrade de PC existente para juegos livianos"],
    notForWho: ["Gaming exigente o 1440p+", "Quien busca solución completa (mejor ver portátiles)"],
    combo: {
      slug: "unitec-fuente-550w",
      note: "550W es el piso, no el techo. Para esta GPU alcanza, pero sin margen para más upgrades.",
    },
    specsHighlight: ["4GB GDDR5 [VERIFICAR]", "Requiere fuente mínima 450-550W [VERIFICAR]"],
    variant: "standard",
  },
  {
    slug: "logitech-brio-4k",
    name: "Cámara Web Logitech Brio 4K",
    brand: "Logitech",
    category: "webcams",
    price: 649900,
    certainty: "condicionado",
    certaintyProfile: "streaming o grabación de contenido en 4K",
    verdict:
      "Solo tiene sentido si grabás contenido o necesitás 4K real. Para reuniones de todos los días es pagar de más.",
    forWho: ["Creadores de contenido", "Streaming profesional"],
    notForWho: ["Reuniones de trabajo estándar (ver C920s)"],
    specsHighlight: ["4K [VERIFICAR fps]", "HDR [VERIFICAR]"],
    variant: "standard",
  },
  {
    slug: "logitech-c920s-pro",
    name: "Cámara WebCam Logitech C920s Pro Full HD",
    brand: "Logitech",
    category: "webcams",
    price: 329900,
    certainty: "alto",
    certaintyProfile: "home office / videollamadas diarias",
    verdict: "Para Zoom de todos los días, esta sobra. Es la opción honesta si no vas a grabar contenido.",
    forWho: ["Home office", "Videollamadas frecuentes"],
    notForWho: ["Grabación de contenido en 4K (ver Brio)"],
    specsHighlight: ["Full HD 1080p [VERIFICAR fps]", "Micrófono integrado [VERIFICAR]"],
    variant: "recommended",
  },
  {
    slug: "logitech-g332",
    name: "Audífonos GAMER Logitech G332",
    brand: "Logitech",
    category: "audio",
    price: 189900,
    certainty: "alto",
    certaintyProfile: "gaming de punto medio calidad-precio",
    verdict: "Buen punto medio. Si buscás algo más económico sin resignar tanto, mirá el Kubite K-15.",
    forWho: ["Gaming casual a intermedio"],
    notForWho: ["Presupuesto muy ajustado (ver Kubite K-15)"],
    specsHighlight: ["Diadema con micrófono [VERIFICAR]", "Conexión 3.5mm/USB [VERIFICAR]"],
    variant: "recommended",
  },
  {
    slug: "unitec-fuente-550w",
    name: "Fuente de Poder Real 550W Unitec",
    brand: "Unitec",
    category: "componentes",
    price: 259900,
    certainty: "medio",
    certaintyProfile: "upgrades puntuales, no builds de alta gama",
    verdict:
      "Vatiaje real, no nominal — eso ya la distingue de la mayoría en ese rango. Para builds de gama alta, quedate corto.",
    forWho: ["Upgrade puntual (ej. GTX 1650)"],
    notForWho: ["Builds de gama alta o multi-GPU"],
    specsHighlight: ["550W reales [VERIFICAR certificación]"],
    variant: "standard",
  },
  {
    slug: "at-impresora-termica-80mm",
    name: "Impresora Térmica AT 80mm USB",
    brand: "AT",
    category: "impresion",
    price: 459900,
    certainty: "alto",
    certaintyProfile: "punto de venta / comercio",
    verdict: "Es de negocio, no doméstica. Si buscás imprimir fotos o documentos, no es esta.",
    forWho: ["Comercios con POS", "Facturación de tiquetes"],
    notForWho: ["Uso doméstico general"],
    specsHighlight: ["Papel térmico 80mm [VERIFICAR]", "Conexión USB [VERIFICAR compatibilidad POS]"],
    variant: "standard",
  },
  {
    slug: "unitec-diadema-gamer",
    name: "Diadema Gamer Unitec",
    brand: "Unitec",
    category: "audio",
    price: 79900,
    certainty: "medio",
    certaintyProfile: "primer setup, presupuesto de entrada",
    verdict: "Para arrancar sin gastar de más. No es para exigirle rendimiento competitivo.",
    forWho: ["Primer setup gamer"],
    notForWho: ["Gaming competitivo exigente (ver G332)"],
    specsHighlight: ["Micrófono flexible [VERIFICAR]"],
    variant: "standard",
  },
  {
    slug: "red-dragon-centrophorus",
    name: "Mouse Centrophorus RGB SQ",
    brand: "Red Dragon",
    category: "mouses",
    price: 119900,
    certainty: "alto",
    certaintyProfile: "gaming con RGB y peso ajustable",
    verdict: "RGB y peso ajustable de verdad, no de marketing. Si solo necesitás productividad, es gasto de más (ver M190).",
    forWho: ["Gamers que quieren personalización"],
    notForWho: ["Uso de oficina/productividad (ver M190)"],
    specsHighlight: ["RGB [VERIFICAR zonas]", "Peso ajustable [VERIFICAR gramaje]"],
    variant: "standard",
  },
  {
    slug: "logitech-m190",
    name: "Mouse Inalámbrico Logitech M190",
    brand: "Logitech",
    category: "mouses",
    price: 69900,
    certainty: "alto",
    certaintyProfile: "productividad, no gaming",
    verdict: "Mouse de oficina honesto. Si buscás RGB y peso ajustable, no es este — mirá el Centrophorus.",
    forWho: ["Home office", "Uso diario de productividad"],
    notForWho: ["Gaming"],
    specsHighlight: ["Inalámbrico 2.4GHz [VERIFICAR alcance]", "Batería [VERIFICAR duración]"],
    variant: "recommended",
  },
  {
    slug: "kubite-k15",
    name: "Audífonos GAMER Kubite K-15",
    brand: "Kubite",
    category: "audio",
    price: 99900,
    certainty: "condicionado",
    certaintyProfile: "alternativa económica al G332",
    verdict: "Cumple si el presupuesto manda. El G332 rinde mejor si podés estirar un poco más.",
    forWho: ["Presupuesto ajustado"],
    notForWho: ["Quien prioriza durabilidad/marca reconocida (ver G332)"],
    specsHighlight: ["Diadema con micrófono [VERIFICAR]"],
    variant: "standard",
  },
];

export const getProductBySlug = (slug: string) =>
  products.find((p) => p.slug === slug);

export const getCatalogCount = () => products.length;

export const getProductsByCategory = (category: string) =>
  products.filter((p) => p.category === category);

export const getRecommendedByGadget = (limit = 4) =>
  products.filter((p) => p.variant === "recommended").slice(0, limit);

export const getRelatedProducts = (slug: string) => {
  const product = getProductBySlug(slug);
  if (!product) return [];

  return products
    .filter((p) => p.slug !== slug && p.category === product.category)
    .slice(0, 3);
};

export const searchProducts = (query: string) => {
  const q = query.toLowerCase();
  return products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.certaintyProfile.toLowerCase().includes(q)
  );
};
