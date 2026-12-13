/**
 * Consulta web acotada al modelo: query + respuesta anclada a recortes.
 * Sin fetch. El recorte no puede inventar números que no estén en los hits.
 */
import type { Product } from "@/data/products";
import { detectFichaTopic, type FichaTopic } from "@/modules/inspector/fichaCoverage";
import { polishAdvisorContent } from "@/modules/inspector/voice";
import type { BraveWebHit } from "@/lib/search/braveWebHits";

export type WebModelHit = BraveWebHit;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const GENERIC_NAME_TOKENS = new Set([
  "portatil",
  "portatiles",
  "laptop",
  "notebook",
  "monitor",
  "tablet",
  "ssd",
  "hdd",
  "nvme",
  "ram",
  "gb",
  "tb",
  "ddr4",
  "ddr5",
]);

export function modelSearchName(product: Product): string {
  const brand = normalize(product.brand);
  const parts = normalize(product.name)
    .split(/[^a-z0-9]+/)
    .filter((token) => {
      if (token.length < 3) return false;
      if (token === brand) return false;
      if (GENERIC_NAME_TOKENS.has(token)) return false;
      return true;
    });
  return [product.brand, ...parts.slice(0, 5)].join(" ").trim();
}

export function topicSearchHint(topic: FichaTopic | null, question: string): string {
  switch (topic) {
    case "military":
      return "MIL-STD-810 rugged certification";
    case "upgrade":
      return "RAM SODIMM upgradeable slots soldered";
    case "battery":
      return "battery Wh hours endurance";
    case "weight":
      return "weight kg";
    case "ports":
      return "ports HDMI USB Thunderbolt";
    case "webcam":
      return "webcam camera";
    case "warranty":
      return "manufacturer warranty";
    case "os":
      return "operating system Windows";
    default:
      return question.replace(/[?¿]/g, "").slice(0, 80);
  }
}

export function buildModelWebQuery(product: Product, question: string): string {
  const topic = detectFichaTopic(question);
  const model = modelSearchName(product);
  const hint = topicSearchHint(topic, question);
  return `${model} ${hint}`.replace(/\s+/g, " ").trim().slice(0, 180);
}

function blobOf(hits: WebModelHit[]): string {
  return normalize(hits.map((h) => `${h.title} ${h.snippet}`).join(" "));
}

function relevantSentences(hits: WebModelHit[], needles: string[]): string[] {
  const found: string[] = [];
  for (const hit of hits) {
    const text = `${hit.snippet}`;
    const n = normalize(text);
    if (needles.some((needle) => n.includes(normalize(needle)))) {
      found.push(`${text} (${hit.host})`);
    }
    if (found.length >= 2) break;
  }
  return found;
}

export function composeWebGroundedReply(input: {
  product: Product;
  question: string;
  hits: WebModelHit[];
  waUrl: string;
}): string {
  const { product, question, hits, waUrl } = input;
  const topic = detectFichaTopic(question);
  const name = product.name;
  const joined = blobOf(hits);

  const header = `En la ficha de tienda de ${name} ese dato no figura.`;
  const footer = `No lo tomo como dato de catálogo. Si lo necesitás cerrado con hoja de fábrica, el equipo te atiende acá: ${waUrl}`;

  if (hits.length === 0) {
    return polishAdvisorContent(
      [
        header,
        "Consulté fuentes públicas del modelo y no me alcanzó para afirmarlo.",
        footer,
      ].join("\n\n")
    );
  }

  if (topic === "military") {
    const claimsCert = /\b(mil-std|mil std|military.?grade|rugged certified)\b/.test(
      joined
    );
    const denies =
      /\b(not rugged|consumer notebook|not military|no es militar)\b/.test(joined);
    const body = claimsCert
      ? `En fuentes públicas algunas páginas mencionan certificación tipo MIL-STD. No está en nuestra ficha, así que no lo doy por cerrado.`
      : denies
        ? `En fuentes públicas no aparece como equipo rugged / MIL-STD. Encaja con una línea de uso general.`
        : `Consulté fuentes públicas del modelo y no aparece certificación militar (MIL-STD). Es típico de líneas rugged, no de este perfil.`;
    return polishAdvisorContent([header, body, footer].join("\n\n"));
  }

  if (topic === "upgrade") {
    const bits = relevantSentences(hits, [
      "sodimm",
      "soldered",
      "soldada",
      "upgradable",
      "upgradeable",
      "slot",
      "ranura",
      "expandable",
    ]);
    const body =
      bits.length > 0
        ? `Lo que encontré en fuentes públicas: ${bits[0]}`
        : "Consulté fuentes públicas y no cierra si la RAM va soldada o si hay ranura libre. No te invento el dato.";
    return polishAdvisorContent([header, body, footer].join("\n\n"));
  }

  const bits = relevantSentences(
    hits,
    normalize(question)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4)
  );
  const excerpt =
    bits[0] ??
    `${hits[0]!.snippet} (${hits[0]!.host})`;

  return polishAdvisorContent(
    [
      header,
      `Consulté fuentes públicas del modelo. Esto es lo más cercano que apareció: ${excerpt}`,
      footer,
    ].join("\n\n")
  );
}

export function formatWebLookupForPrompt(
  product: Product,
  question: string,
  hits: WebModelHit[]
): string[] {
  if (hits.length === 0) return [];
  const lines = [
    `WEB_MODELO para ${product.name} (fuentes públicas, NO es ficha de tienda. Precio y stock solo de PRODUCTOS):`,
    `Pregunta: ${question.slice(0, 200)}`,
  ];
  for (const hit of hits) {
    lines.push(`- ${hit.host}: ${hit.snippet}`);
  }
  lines.push(
    "Regla: afirmá solo lo que esté en estos recortes. Si no alcanza, decí que no lo encontraste con certeza. Aclará que lo consultaste afuera de la ficha."
  );
  return lines;
}
