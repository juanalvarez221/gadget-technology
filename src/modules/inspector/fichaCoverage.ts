/**
 * Qué puede responder la ficha de tienda vs. qué hay que buscar afuera.
 * Puro: lo usa el motor local, el orquestador y los tests.
 */
import type { Product } from "@/data/products";
import {
  isProductSpecQuestion,
} from "@/modules/inspector/focusedProduct";

export type FichaTopic =
  | "price"
  | "ram_amount"
  | "storage"
  | "gpu"
  | "screen"
  | "military"
  | "upgrade"
  | "battery"
  | "weight"
  | "ports"
  | "webcam"
  | "warranty"
  | "os"
  | "other_spec";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function catalogFichaText(product: Product): string {
  return normalize(
    [
      product.name,
      product.brand,
      product.verdict,
      product.certaintyProfile,
      ...(product.specsHighlight ?? []),
      ...(product.forWho ?? []),
      ...(product.notForWho ?? []),
      product.filterSpecs.ramGb != null ? `ram ${product.filterSpecs.ramGb} gb` : "",
      product.filterSpecs.dedicatedGpu === true ? "gpu dedicada" : "",
      product.filterSpecs.dedicatedGpu === false ? "igpu integrada" : "",
      product.filterSpecs.gpuFamily ?? "",
      product.filterSpecs.screenInches != null
        ? `${product.filterSpecs.screenInches} pulgadas`
        : "",
      product.filterSpecs.screenHz != null ? `${product.filterSpecs.screenHz} hz` : "",
      product.filterSpecs.resolution ?? "",
    ].join(" ")
  );
}

export function detectFichaTopic(question: string): FichaTopic | null {
  const t = normalize(question);
  if (!t) return null;
  if (/\b(precio|vale|cuesta|cop)\b/.test(t)) return "price";
  if (
    /\b(militar|mil-std|mil std|rugged|certificacion militar)\b/.test(t)
  ) {
    return "military";
  }
  if (
    /\b(ampliar|actualiz|upgrade|ranura|soldada|extraible|sodimm|expandible|se le puede|se le podra|se puede mejorar|se puede ampliar)\b/.test(
      t
    )
  ) {
    return "upgrade";
  }
  if (/\b(bateria|autonomia|wh\b|horas de)\b/.test(t)) return "battery";
  if (/\b(pesa|peso|kg|gramos)\b/.test(t)) return "weight";
  if (/\b(puerto|hdmi|usb|thunderbolt|rj45|lector|sd)\b/.test(t)) return "ports";
  if (/\b(webcam|camara|c[aá]mara)\b/.test(t)) return "webcam";
  if (/\b(garantia|garantía)\b/.test(t)) return "warranty";
  if (/\b(windows|linux|sistema operativo|\bos\b)\b/.test(t)) return "os";
  if (/\b(gpu|grafica|gráfica|dedicada|igpu)\b/.test(t)) return "gpu";
  if (/\b(pulgada|pantalla|oled|hz|resolucion|4k|fhd|qhd)\b/.test(t)) {
    return "screen";
  }
  if (/\b(ssd|hdd|nvme|almacen|disco)\b/.test(t)) return "storage";
  if (/\b(ram|memoria)\b/.test(t)) return "ram_amount";
  if (isProductSpecQuestion(question)) return "other_spec";
  return null;
}

function fichaHas(ficha: string, needles: string[]): boolean {
  return needles.some((n) => ficha.includes(normalize(n)));
}

export function catalogCoversTopic(product: Product, question: string): boolean {
  const topic = detectFichaTopic(question);
  if (!topic) return true;
  const ficha = catalogFichaText(product);
  const ram = product.filterSpecs.ramGb;
  const storage = (product.specsHighlight ?? []).some((s) =>
    /ssd|hdd|nvme|almacen|disco|\bgb\b|\btb\b/i.test(s)
  );

  switch (topic) {
    case "price":
      return true;
    case "ram_amount":
      return ram != null || fichaHas(ficha, ["ram"]);
    case "storage":
      return storage;
    case "gpu":
      return product.filterSpecs.dedicatedGpu !== undefined || fichaHas(ficha, ["gpu"]);
    case "screen":
      return (
        product.filterSpecs.screenInches != null ||
        product.filterSpecs.screenHz != null ||
        Boolean(product.filterSpecs.resolution) ||
        fichaHas(ficha, ["pulgada", "hz", "oled", "fhd", "qhd"])
      );
    case "military":
      return fichaHas(ficha, ["militar", "mil-std", "rugged", "mil std"]);
    case "upgrade":
      return fichaHas(ficha, [
        "soldada",
        "ranura",
        "sodimm",
        "expandible",
        "actualizable",
        "extraible",
      ]);
    case "battery":
      return fichaHas(ficha, ["bateria", "wh", "autonomia"]);
    case "weight":
      return fichaHas(ficha, ["kg", "peso", "gramos"]);
    case "ports":
      return fichaHas(ficha, ["hdmi", "usb", "thunderbolt", "rj45", "puerto"]);
    case "webcam":
      return fichaHas(ficha, ["webcam", "camara"]);
    case "warranty":
      return fichaHas(ficha, ["garantia"]);
    case "os":
      return fichaHas(ficha, ["windows", "linux", "chromeos"]);
    case "other_spec":
      return false;
    default:
      return false;
  }
}

/**
 * Pregunta de ficha sobre un SKU anclado que la tienda no puede cerrar sola.
 */
export function questionNeedsWebLookup(
  product: Product,
  question: string
): boolean {
  const topic = detectFichaTopic(question);
  const asking =
    isProductSpecQuestion(question) ||
    (topic != null && topic !== "price");
  if (!asking || topic === "price") return false;
  return !catalogCoversTopic(product, question);
}
