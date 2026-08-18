/**
 * Tipo comercial del SKU vs. categoría de vitrina.
 * Una batería o un cargador pueden mencionar ThinkPad/Latitude en el nombre
 * y NO son un portátil: no deben listarse ni recomendarse como equipo.
 */
import {
  inferVisualType,
  type VisualType,
} from "@/lib/catalog/productVisualType";

const VISUAL_TO_STOREFRONT: Record<VisualType, string> = {
  laptop: "portatiles",
  aio: "portatiles",
  tablet: "tablets",
  monitor: "monitores",
  webcam: "webcams",
  mouse: "mouses",
  keyboard: "teclados",
  "combo-km": "teclados",
  headset: "audio",
  speaker: "audio",
  printer: "impresion",
  gpu: "componentes",
  cpu: "componentes",
  motherboard: "componentes",
  psu: "componentes",
  chassis: "componentes",
  "desktop-pc": "componentes",
  "cooler-fan": "componentes",
  "ram-sodimm": "componentes",
  "ram-dimm": "componentes",
  "ssd-m2": "componentes",
  "ssd-sata": "componentes",
  hdd: "componentes",
  "power-strip": "energia",
  "adapter-wifi": "redes",
  "adapter-bt": "redes",
  "adapter-rj45": "redes",
  "adapter-video": "redes",
  "cable-ethernet": "redes",
  "network-switch": "redes",
  battery: "accesorios",
  charger: "accesorios",
  accessory: "accesorios",
  "cooling-pad": "accesorios",
  "stand-laptop": "accesorios",
  "stand-monitor": "accesorios",
  "cable-hdmi": "accesorios",
  "cable-displayport": "accesorios",
  "cable-usb": "accesorios",
  enclosure: "accesorios",
  "thermal-paste": "accesorios",
  software: "accesorios",
};

const COMPLETE_DEVICE_VISUALS = new Set<VisualType>([
  "laptop",
  "aio",
  "tablet",
  "monitor",
  "webcam",
  "mouse",
  "keyboard",
  "combo-km",
  "headset",
  "speaker",
  "printer",
  "desktop-pc",
]);

export interface NamedCatalogItem {
  name: string;
  brand?: string;
  category: string;
}

export function visualTypeOf(product: NamedCatalogItem): VisualType {
  return inferVisualType(product.name, product.category, product.brand ?? "");
}

/** Categoría de vitrina según lo que ES el SKU, no según palabras del título. */
export function storefrontCategoryForProduct(product: NamedCatalogItem): string {
  return VISUAL_TO_STOREFRONT[visualTypeOf(product)] ?? product.category;
}

export function belongsInStorefrontCategory(
  product: NamedCatalogItem,
  category: string
): boolean {
  return storefrontCategoryForProduct(product) === category;
}

export function isCompleteDevice(product: NamedCatalogItem): boolean {
  return COMPLETE_DEVICE_VISUALS.has(visualTypeOf(product));
}

/** Equipo armado (portátil / AIO), no recambio. */
export function isCompleteLaptop(product: NamedCatalogItem): boolean {
  const visual = visualTypeOf(product);
  return visual === "laptop" || visual === "aio";
}

export function isLaptopSparePart(product: NamedCatalogItem): boolean {
  const visual = visualTypeOf(product);
  return visual === "battery" || visual === "charger";
}

export function filterByStorefrontCategory<T extends NamedCatalogItem>(
  products: T[],
  category: string
): T[] {
  return products.filter((p) => belongsInStorefrontCategory(p, category));
}
