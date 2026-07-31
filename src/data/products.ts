// Catálogo de Gadget Technology — seed expandido (packshots fondo blanco).
// Precios: inventados con criterio de mercado colombiano.
// Specs técnicas marcadas: confirmar variante exacta antes de publicar.

import type { ProductFilterSpecs } from "@/types/filterSpecs";
import { catalogExpansion } from "@/data/catalogExpansion";
import { finalizeProductSales } from "@/lib/productSalesCopy";

export type Certainty = "alto" | "medio" | "condicionado";

/** Perfil de uso — campo de producción (CMS/admin), no se infiere del nombre */
export type UsageProfile = "gaming" | "office" | "creator" | "business" | "general";

/** Condición comercial del equipo */
export type ProductCondition = "new" | "refurbished";

/** Relación curada entre productos — prioritaria frente a scoring heurístico */
export interface ProductRelationRef {
  slug: string;
  reason: string;
}

export interface Product {
  slug: string;
  name: string;
  brand: string;
  /**
   * Slug de categoría — `string` para soportar categorías dinámicas (Postgres/CMS).
   * Slugs conocidos del enum `product_category`: portatiles, reacondicionados,
   * tablets, monitores, componentes, webcams, audio, mouses, impresion.
   */
  category: string;
  /** new = nuevo; refurbished = 2da / reacondicionado. Default vía finalizeProductSales. */
  condition?: ProductCondition;
  price: number; // COP
  usageProfile: UsageProfile;
  certainty: Certainty;
  certaintyProfile: string;
  verdict: string;
  forWho: string[];
  notForWho: string[];
  /** Relación legacy 1:1; preferí `compatibleWith` para producción */
  combo?: { slug: string; note: string };
  /** Pares curados (admin/CMS). Fuente de verdad de “van bien con” */
  compatibleWith?: ProductRelationRef[];
  specsHighlight: string[];
  filterSpecs: ProductFilterSpecs;
  variant: "standard" | "recommended" | "anchor";
  /** Packshot / foto real (fondo blanco o claro) */
  image: string;
  /** Ángulos adicionales */
  gallery?: string[];
}

const coreProducts: Product[] = [
  {
    slug: "acer-predator-helios-300",
    name: "Portátil ACER Predator Helios 300 PH317-54-70ED",
    brand: "Acer",
    category: "portatiles",
    price: 6499900,
    usageProfile: "gaming",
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
    compatibleWith: [
      {
        slug: "lg-ultragear-32gn650",
        reason: "Aprovechás el GPU con 165Hz reales. Sin este monitor, el Helios no muestra lo que puede.",
      },
      {
        slug: "logitech-g332",
        reason: "Audio con micrófono acorde a un setup de alto rendimiento",
      },
      {
        slug: "red-dragon-centrophorus",
        reason: "Mouse gaming que completa el kit del Helios",
      },
    ],
    specsHighlight: [
      'Pantalla 17.3"',
      "GPU dedicada",
      "RAM",
    ],
    filterSpecs: {
      ramGb: 16,
      dedicatedGpu: true,
      gpuFamily: "nvidia-rtx",
      screenInches: 17.3,
      screenOled: false,
      screenHz: 144,
    },
    variant: "anchor",
    image: "/products/acer-predator-helios-300.jpg",
    gallery: ["/products/acer-predator-helios-300-2.jpg"],
  },
  {
    slug: "lg-ultragear-32gn650",
    name: "Monitor Gaming LG UltraGear 32GN650",
    brand: "LG",
    category: "monitores",
    price: 1399900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming 1440p con GPU dedicada",
    verdict:
      "Buen salto de resolución y refresco si ya tenés una GPU que lo justifique. Sin GPU dedicada, es gasto adelantado.",
    forWho: ["Gamers con GPU dedicada", "Setup dual con portátil gamer"],
    notForWho: ["PC de oficina sin GPU dedicada"],
    compatibleWith: [
      {
        slug: "acer-predator-helios-300",
        reason: "Portátil con GPU capaz de mover QHD a alta tasa de refresco",
      },
      {
        slug: "msi-gtx-1650",
        reason: "GPU de escritorio para aprovechar este panel",
      },
    ],
    specsHighlight: ['32" QHD', "Alta tasa de refresco"],
    filterSpecs: {
      screenInches: 32,
      resolution: "qhd",
      refreshHz: 165,
      screenOled: false,
    },
    variant: "recommended",
    image: "/products/lg-ultragear-32gn650.jpg",
    gallery: [
      "/products/lg-ultragear-32gn650-3.jpg",
    ],
  },
  {
    slug: "msi-gtx-1650",
    name: "Tarjeta de Video MSI GeForce GTX 1650",
    brand: "MSI",
    category: "componentes",
    price: 899900,
    usageProfile: "gaming",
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
    compatibleWith: [
      {
        slug: "unitec-fuente-550w",
        reason: "550W es el piso, no el techo. Para esta GPU alcanza, pero sin margen para más upgrades.",
      },
      {
        slug: "lg-ultragear-32gn650",
        reason: "Panel para ver el salto que da la GPU",
      },
    ],
    specsHighlight: ["4GB GDDR5", "Requiere fuente mínima 450-550W"],
    filterSpecs: {
      componentType: "gpu",
      gpuFamily: "nvidia-gtx",
      vramGb: 4,
    },
    variant: "standard",
    image: "/products/msi-gtx-1650-2.jpg",
    gallery: ["/products/msi-gtx-1650.jpg", "/products/msi-gtx-1650-3.jpg"],
  },
  {
    slug: "logitech-brio-4k",
    name: "Cámara Web Logitech Brio 4K",
    brand: "Logitech",
    category: "webcams",
    price: 649900,
    usageProfile: "creator",
    certainty: "condicionado",
    certaintyProfile: "streaming o grabación de contenido en 4K",
    verdict:
      "Solo tiene sentido si grabás contenido o necesitás 4K real. Para reuniones de todos los días es pagar de más.",
    forWho: ["Creadores de contenido", "Streaming profesional"],
    notForWho: ["Reuniones de trabajo estándar (ver C920s)"],
    compatibleWith: [
      {
        slug: "logitech-g332",
        reason: "Audio con micrófono para streams y grabación",
      },
    ],
    specsHighlight: ["4K", "HDR"],
    filterSpecs: {
      maxResolution: "4k",
      hdr: true,
    },
    variant: "standard",
    image: "/products/logitech-brio-4k.jpg",
    gallery: [
      "/products/logitech-brio-4k-2.jpg",
      "/products/logitech-brio-4k-3.jpg",
    ],
  },
  {
    slug: "logitech-c920s-pro",
    name: "Cámara WebCam Logitech C920s Pro Full HD",
    brand: "Logitech",
    category: "webcams",
    price: 329900,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "home office / videollamadas diarias",
    verdict: "Para Zoom de todos los días, esta sobra. Es la opción honesta si no vas a grabar contenido.",
    forWho: ["Home office", "Videollamadas frecuentes"],
    notForWho: ["Grabación de contenido en 4K (ver Brio)"],
    compatibleWith: [
      {
        slug: "logitech-m190",
        reason: "Mouse de productividad para el mismo escritorio",
      },
    ],
    specsHighlight: ["Full HD 1080p", "Micrófono integrado"],
    filterSpecs: {
      maxResolution: "1080p",
      hdr: false,
    },
    variant: "recommended",
    image: "/products/logitech-c920s-pro.jpg",
    gallery: [
      "/products/logitech-c920s-pro-2.jpg",
      "/products/logitech-c920s-pro-3.jpg",
    ],
  },
  {
    slug: "logitech-g332",
    name: "Audífonos GAMER Logitech G332",
    brand: "Logitech",
    category: "audio",
    price: 189900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming de punto medio calidad-precio",
    verdict: "Buen punto medio. Si buscás algo más económico sin resignar tanto, mirá el Kubite K-15.",
    forWho: ["Gaming casual a intermedio"],
    notForWho: ["Presupuesto muy ajustado (ver Kubite K-15)"],
    compatibleWith: [
      {
        slug: "red-dragon-centrophorus",
        reason: "Mouse del mismo perfil gaming",
      },
      {
        slug: "acer-predator-helios-300",
        reason: "Portátil donde suele usarse esta diadema",
      },
    ],
    specsHighlight: ["Diadema con micrófono", "Conexión 3.5mm/USB"],
    filterSpecs: {
      connection: "usb",
      hasMicrophone: true,
    },
    variant: "recommended",
    image: "/products/logitech-g332.jpg",
    gallery: [
      "/products/logitech-g332-2.jpg",
      "/products/logitech-g332-3.jpg",
    ],
  },
  {
    slug: "unitec-fuente-550w",
    name: "Fuente de Poder Real 550W Unitec",
    brand: "Unitec",
    category: "componentes",
    price: 259900,
    usageProfile: "general",
    certainty: "medio",
    certaintyProfile: "upgrades puntuales, no builds de alta gama",
    verdict:
      "Vatiaje real, no nominal — eso ya la distingue de la mayoría en ese rango. Para builds de gama alta, quedate corto.",
    forWho: ["Upgrade puntual (ej. GTX 1650)"],
    notForWho: ["Builds de gama alta o multi-GPU"],
    compatibleWith: [
      {
        slug: "msi-gtx-1650",
        reason: "GPU que suele ir con esta fuente",
      },
    ],
    specsHighlight: ["550W reales"],
    filterSpecs: {
      componentType: "psu",
      wattage: 550,
    },
    variant: "standard",
    image: "/products/unitec-fuente-550w.jpg",
    gallery: [
      "/products/unitec-fuente-550w-2.jpg",
      "/products/unitec-fuente-550w-3.jpg",
    ],
  },
  {
    slug: "at-impresora-termica-80mm",
    name: "Impresora Térmica AT 80mm USB",
    brand: "AT",
    category: "impresion",
    price: 459900,
    usageProfile: "business",
    certainty: "alto",
    certaintyProfile: "punto de venta / comercio",
    verdict: "Es de negocio, no doméstica. Si buscás imprimir fotos o documentos, no es esta.",
    forWho: ["Comercios con POS", "Facturación de tiquetes"],
    notForWho: ["Uso doméstico general"],
    compatibleWith: [],
    specsHighlight: ["Papel térmico 80mm", "Conexión USB"],
    filterSpecs: {
      paperWidthMm: 80,
      interfaceType: "usb",
    },
    variant: "standard",
    image: "/products/at-impresora-termica-80mm.jpg",
    gallery: ["/products/at-impresora-termica-80mm-2.jpg"],
  },
  {
    slug: "unitec-diadema-gamer",
    name: "Diadema Gamer Unitec",
    brand: "Unitec",
    category: "audio",
    price: 79900,
    usageProfile: "gaming",
    certainty: "medio",
    certaintyProfile: "primer setup, presupuesto de entrada",
    verdict: "Para arrancar sin gastar de más. No es para exigirle rendimiento competitivo.",
    forWho: ["Primer setup gamer"],
    notForWho: ["Gaming competitivo exigente (ver G332)"],
    compatibleWith: [
      {
        slug: "red-dragon-centrophorus",
        reason: "Kit de entrada gaming accesible",
      },
    ],
    specsHighlight: ["Micrófono flexible"],
    filterSpecs: {
      connection: "3.5mm",
      hasMicrophone: true,
    },
    variant: "standard",
    image: "/products/unitec-diadema-gamer.jpg",
    gallery: ["/products/unitec-diadema-gamer-2.jpg"],
  },
  {
    slug: "red-dragon-centrophorus",
    name: "Mouse Centrophorus RGB SQ",
    brand: "Red Dragon",
    category: "mouses",
    price: 119900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming con RGB y peso ajustable",
    verdict: "RGB y peso ajustable de verdad, no de marketing. Si solo necesitás productividad, es gasto de más (ver M190).",
    forWho: ["Gamers que quieren personalización"],
    notForWho: ["Uso de oficina/productividad (ver M190)"],
    compatibleWith: [
      {
        slug: "logitech-g332",
        reason: "Diadema del mismo perfil gaming",
      },
    ],
    specsHighlight: ["RGB", "Peso ajustable"],
    filterSpecs: {
      wireless: false,
      rgb: true,
      adjustableWeight: true,
    },
    variant: "standard",
    image: "/products/red-dragon-centrophorus.jpg",
  },
  {
    slug: "logitech-m190",
    name: "Mouse Inalámbrico Logitech M190",
    brand: "Logitech",
    category: "mouses",
    price: 69900,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "productividad, no gaming",
    verdict: "Mouse de oficina honesto. Si buscás RGB y peso ajustable, no es este — mirá el Centrophorus.",
    forWho: ["Home office", "Uso diario de productividad"],
    notForWho: ["Gaming"],
    compatibleWith: [
      {
        slug: "logitech-c920s-pro",
        reason: "Webcam Full HD para el mismo escritorio de trabajo",
      },
    ],
    specsHighlight: ["Inalámbrico 2.4GHz", "Batería"],
    filterSpecs: {
      wireless: true,
      rgb: false,
      adjustableWeight: false,
    },
    variant: "recommended",
    image: "/products/logitech-m190.jpg",
    gallery: ["/products/logitech-m190-2.jpg"],
  },
  {
    slug: "kubite-k15",
    name: "Audífonos GAMER Kubite K-15",
    brand: "Kubite",
    category: "audio",
    price: 99900,
    usageProfile: "gaming",
    certainty: "condicionado",
    certaintyProfile: "alternativa económica al G332",
    verdict: "Cumple si el presupuesto manda. El G332 rinde mejor si podés estirar un poco más.",
    forWho: ["Presupuesto ajustado"],
    notForWho: ["Quien prioriza durabilidad/marca reconocida (ver G332)"],
    compatibleWith: [
      {
        slug: "red-dragon-centrophorus",
        reason: "Mouse gaming de rango cercano",
      },
    ],
    specsHighlight: ["Diadema con micrófono"],
    filterSpecs: {
      connection: "3.5mm",
      hasMicrophone: true,
    },
    variant: "standard",
    image: "/products/kubite-k15.jpg",
    gallery: ["/products/kubite-k15-2.jpg", "/products/kubite-k15-3.jpg"],
  },
  {
    slug: "asus-tuf-gaming-f15",
    name: "Portátil ASUS TUF Gaming F15",
    brand: "Asus",
    category: "portatiles",
    price: 4299900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming 1080p portátil con mejor movilidad que el Helios",
    verdict:
      "Buen equilibrio entre potencia y peso. Si necesitás 17 pulgadas y tope de catálogo, mirá el Helios; si viajás seguido, este suele ser más razonable.",
    forWho: ["Gaming portátil", "Estudiantes que también juegan"],
    notForWho: ["Solo ofimática liviana (pagarías de más)"],
    compatibleWith: [
      {
        slug: "lg-27mp400",
        reason: "Monitor de apoyo para escritorio sin sobredimensionar",
      },
      {
        slug: "logitech-g203",
        reason: "Mouse gaming claro y económico para completar el setup",
      },
      {
        slug: "logitech-g332",
        reason: "Diadema de punto medio para sesiones largas",
      },
    ],
    specsHighlight: ['15.6"', "GPU dedicada", "RAM"],
    filterSpecs: {
      ramGb: 16,
      dedicatedGpu: true,
      gpuFamily: "nvidia-rtx",
      screenInches: 15.6,
      screenOled: false,
      screenHz: 144,
    },
    variant: "recommended",
    image: "/products/asus-tuf-gaming-f15.jpg",
  },
  {
    slug: "lg-27mp400",
    name: "Monitor LG 27MP400 27\" Full HD",
    brand: "LG",
    category: "monitores",
    price: 699900,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "ofimática y productividad diaria",
    verdict:
      "Monitor honesto para trabajo. Si buscás 1440p y alto refresco para GPU dedicada, mirá el UltraGear.",
    forWho: ["Home office", "Estudio", "Segundo monitor de productividad"],
    notForWho: ["Gaming competitivo (ver UltraGear)"],
    compatibleWith: [
      {
        slug: "logitech-c270",
        reason: "Webcam de entrada para el mismo escritorio",
      },
      {
        slug: "logitech-m190",
        reason: "Mouse de productividad para el setup de oficina",
      },
      {
        slug: "asus-tuf-gaming-f15",
        reason: "Portátil que se beneficia de pantalla externa FHD",
      },
    ],
    specsHighlight: ['27" Full HD', "Panel IPS"],
    filterSpecs: {
      screenInches: 27,
      resolution: "fhd",
      refreshHz: 75,
      screenOled: false,
    },
    variant: "recommended",
    image: "/products/lg-27mp400.jpg",
  },
  {
    slug: "logitech-c270",
    name: "Cámara Web Logitech C270 HD",
    brand: "Logitech",
    category: "webcams",
    price: 149900,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "videollamadas básicas sin pagar de más",
    verdict:
      "Opción de entrada clara. Si las reuniones son diarias y querés Full HD más estable, subí a la C920s.",
    forWho: ["Uso ocasional", "Presupuesto ajustado"],
    notForWho: ["Contenido o imagen profesional (ver C920s o Brio)"],
    compatibleWith: [
      {
        slug: "logitech-h390",
        reason: "Audio USB para llamadas claras en el mismo escritorio",
      },
      {
        slug: "lg-27mp400",
        reason: "Monitor de oficina donde suele montarse la webcam",
      },
    ],
    specsHighlight: ["HD 720p", "Micrófono integrado"],
    filterSpecs: {
      maxResolution: "720p",
      hdr: false,
    },
    variant: "standard",
    image: "/products/logitech-c270.jpg",
  },
  {
    slug: "logitech-g203",
    name: "Mouse Gamer Logitech G203 Lightsync",
    brand: "Logitech",
    category: "mouses",
    price: 129900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming de entrada con marca confiable",
    verdict:
      "Simple, preciso y sin drama. Si querés peso ajustable y más personalización, mirá el Centrophorus.",
    forWho: ["Primer mouse gamer", "FPS casual"],
    notForWho: ["Productividad pura (ver M190)"],
    compatibleWith: [
      {
        slug: "asus-tuf-gaming-f15",
        reason: "Par natural para portátil gamer",
      },
      {
        slug: "logitech-g332",
        reason: "Diadema del mismo ecosistema Logitech gamer",
      },
    ],
    specsHighlight: ["Sensor óptico", "RGB Lightsync"],
    filterSpecs: {
      wireless: false,
      rgb: true,
      adjustableWeight: false,
    },
    variant: "recommended",
    image: "/products/logitech-g203.jpg",
  },
  {
    slug: "logitech-h390",
    name: "Audífonos Logitech H390 USB",
    brand: "Logitech",
    category: "audio",
    price: 159900,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "llamadas y home office",
    verdict:
      "Hechos para hablar claro, no para RGB. Si buscás gaming, mirá el G332.",
    forWho: ["Home office", "Atención al cliente", "Clases virtuales"],
    notForWho: ["Gaming competitivo (ver G332)"],
    compatibleWith: [
      {
        slug: "logitech-c270",
        reason: "Webcam de entrada para el kit de videollamadas",
      },
      {
        slug: "logitech-c920s-pro",
        reason: "Webcam Full HD si subís el nivel de imagen",
      },
    ],
    specsHighlight: ["USB plug-and-play", "Micrófono con cancelación"],
    filterSpecs: {
      connection: "usb",
      hasMicrophone: true,
    },
    variant: "recommended",
    image: "/products/logitech-h390.jpg",
  },
  {
    slug: "msi-rtx-3050",
    name: "Tarjeta de Video MSI GeForce RTX 3050",
    brand: "MSI",
    category: "componentes",
    price: 1299900,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "upgrade gaming 1080p con DLSS",
    verdict:
      "Salto claro frente a la GTX 1650. Pedí fuente con margen real (650W) si el gabinete ya está justo.",
    forWho: ["Upgrade de PC gamer 1080p", "Quien ya tiene monitor adecuado"],
    notForWho: ["Builds de ultra presupuesto (ver GTX 1650)"],
    compatibleWith: [
      {
        slug: "unitec-fuente-650w",
        reason: "Más margen que 550W para esta GPU",
      },
      {
        slug: "lg-ultragear-32gn650",
        reason: "Panel para aprovechar el salto de rendimiento",
      },
    ],
    specsHighlight: ["8GB GDDR6", "Ray Tracing / DLSS"],
    filterSpecs: {
      componentType: "gpu",
      gpuFamily: "nvidia-rtx",
      vramGb: 8,
    },
    variant: "recommended",
    image: "/products/msi-rtx-3050.jpg",
  },
  {
    slug: "unitec-fuente-650w",
    name: "Fuente de Poder Real 650W Unitec",
    brand: "Unitec",
    category: "componentes",
    price: 329900,
    usageProfile: "general",
    certainty: "alto",
    certaintyProfile: "builds de gama media con margen",
    verdict:
      "Más aire que la de 550W. Tiene sentido si pensás en RTX 3050 u otro upgrade cercano.",
    forWho: ["Upgrade a GPU de gama media", "PC con margen a futuro"],
    notForWho: ["Solo ofimática sin GPU dedicada (pagarías de más)"],
    compatibleWith: [
      {
        slug: "msi-rtx-3050",
        reason: "GPU que se beneficia de este wattage",
      },
      {
        slug: "msi-gtx-1650",
        reason: "También válida con holgura, si preferís no ir justo",
      },
    ],
    specsHighlight: ["650W reales"],
    filterSpecs: {
      componentType: "psu",
      wattage: 650,
    },
    variant: "standard",
    image: "/products/unitec-fuente-650w.jpg",
  },
];

/** Catálogo completo = seed core + expansión, con fichas de venta normalizadas */
export const products: Product[] = [...coreProducts, ...catalogExpansion].map(
  finalizeProductSales
);

export const getProductBySlug = (slug: string) =>
  products.find((p) => p.slug === slug);

export const getCatalogCount = () => products.length;

export const getProductsByCategory = (category: string) =>
  products.filter((p) => p.category === category);

export const getRecommendedByGadget = (limit = 4) =>
  products.filter((p) => p.variant === "recommended").slice(0, limit);

/** Destacados para carrusel: recomendados + alta demanda (certeza alta) */
export const getFeaturedCarouselProducts = () => {
  const recommended = products.filter((p) => p.variant === "recommended");
  const popular = products.filter(
    (p) => p.variant !== "recommended" && p.certainty === "alto"
  );

  const seen = new Set<string>();
  return [...recommended, ...popular].filter((p) => {
    if (seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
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
