import { detectCategoryHint } from "@/modules/inspector/discovery";
import { resolveLockedCategory } from "@/modules/inspector/conversationSlots";

/**
 * Lightweight profile inferred from the visitor's own words.
 * Used to personalize recommendations. never invents facts that weren't said.
 */

export interface ClientPersona {
  displayName: string | null;
  occupation: string | null;
  categorySlug: string | null;
  useCase: string | null;
}

const NAME_STOPWORDS = new Set([
  "estudiante",
  "estudiantes",
  "disenador",
  "diseñador",
  "disenadora",
  "diseñadora",
  "programador",
  "programadora",
  "desarrollador",
  "desarrolladora",
  "contador",
  "contadora",
  "arquitecto",
  "arquitecta",
  "profesor",
  "profesora",
  "docente",
  "vendedor",
  "vendedora",
  "emprendedor",
  "emprendedora",
  "gamer",
  "streamer",
  "editor",
  "editora",
  "fotografo",
  "fotógrafo",
  "fotografa",
  "fotógrafa",
  "ingeniero",
  "ingeniera",
  "nuevo",
  "nueva",
  "un",
  "una",
  "el",
  "la",
  "de",
  "en",
  "para",
  "que",
  "muy",
  "mas",
  "más",
  "yo",
  "tu",
  "tú",
]);

const OCCUPATION_PATTERNS: Array<{ label: string; needles: string[] }> = [
  {
    label: "estudiante",
    needles: [
      "estudiante",
      "estudio",
      "estudiar",
      "universidad",
      "la u",
      "colegio",
      "clases",
      "semestre",
      "carrera",
    ],
  },
  {
    label: "diseño / creación visual",
    needles: [
      "disenador",
      "diseñador",
      "diseño",
      "diseno",
      "figma",
      "illustrator",
      "photoshop",
      "after effects",
    ],
  },
  {
    label: "edición de video",
    needles: ["premiere", "davinci", "edicion de video", "edición de video", "editar video"],
  },
  {
    label: "desarrollo de software",
    needles: [
      "programar",
      "programacion",
      "programación",
      "programador",
      "desarrollador",
      "desarrollo",
      "codigo",
      "código",
      "fullstack",
      "front end",
      "backend",
    ],
  },
  {
    label: "oficina / contabilidad",
    needles: [
      "contador",
      "contabilidad",
      "excel",
      "oficina",
      "ofimatica",
      "ofimática",
      "home office",
    ],
  },
  {
    label: "arquitectura / CAD",
    needles: ["arquitecto", "autocad", "revit", "sketchup", "planos"],
  },
  {
    label: "gaming",
    needles: ["gamer", "gaming", "jugar", "juegos", "valorant", "fortnite"],
  },
  {
    label: "streaming / contenido",
    needles: ["streamer", "streaming", "twitch", "youtube"],
  },
  {
    label: "negocio / comercio",
    needles: [
      "negocio",
      "tienda",
      "comercio",
      "punto de venta",
      "pos",
      "factur",
      "local",
      "mostrador",
      "sexshop",
      "sex shop",
    ],
  },
  {
    label: "docencia",
    needles: ["profesor", "profesora", "docente", "dar clases"],
  },
  {
    label: "fotografía",
    needles: ["fotografo", "fotógrafo", "fotografia", "fotografía", "lightroom"],
  },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function titleCaseName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function extractDisplayName(blob: string): string | null {
  const patterns = [
    /\bme llamo\s+([a-záéíóúñü]{2,24}(?:\s+[a-záéíóúñü]{2,24})?)\b/i,
    /\bmi nombre es\s+([a-záéíóúñü]{2,24}(?:\s+[a-záéíóúñü]{2,24})?)\b/i,
    /\bsoy\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñü]{1,23})\b/,
  ];

  for (const re of patterns) {
    const match = blob.match(re);
    const candidate = match?.[1]?.trim();
    if (!candidate) continue;
    const first = candidate.split(/\s+/)[0] ?? "";
    if (NAME_STOPWORDS.has(normalize(first))) continue;
    if (!/^[a-záéíóúñü]+(?:\s+[a-záéíóúñü]+)?$/i.test(candidate)) continue;
    return titleCaseName(candidate);
  }
  return null;
}

function extractOccupation(blob: string): string | null {
  const t = normalize(blob);
  for (const row of OCCUPATION_PATTERNS) {
    if (row.needles.some((n) => t.includes(normalize(n)))) return row.label;
  }
  return null;
}

function extractUseCase(blob: string): string | null {
  const t = normalize(blob);
  const snippets: string[] = [];

  const para = blob.match(/\bpara\s+([^.,!?\n]{4,80})/i);
  if (para?.[1]) snippets.push(para[1].trim());

  if (/\bzoom\b/i.test(blob) || /\breuniones\b/i.test(t)) snippets.push("reuniones / Zoom");
  if (/\bfigma\b/i.test(t)) snippets.push("Figma");
  if (/\billustrator\b/i.test(t)) snippets.push("Illustrator");
  if (/\bphotoshop\b/i.test(t)) snippets.push("Photoshop");
  if (/\bpremiere\b/i.test(t)) snippets.push("Premiere");
  if (/\bexcel\b/i.test(t)) snippets.push("Excel");

  const unique = [...new Set(snippets)].slice(0, 3);
  return unique.length > 0 ? unique.join(", ") : null;
}

/** Infer a consultative persona from the conversation blob (user turns). */
export function inferClientPersona(conversationBlob: string): ClientPersona {
  const blob = conversationBlob.trim();
  if (!blob) {
    return {
      displayName: null,
      occupation: null,
      categorySlug: null,
      useCase: null,
    };
  }

  return {
    displayName: extractDisplayName(blob),
    occupation: extractOccupation(blob),
    categorySlug: resolveLockedCategory(blob) ?? detectCategoryHint(blob),
    useCase: extractUseCase(blob),
  };
}

export function hasPersonaSignal(persona: ClientPersona): boolean {
  return Boolean(
    persona.displayName ||
      persona.occupation ||
      persona.categorySlug ||
      persona.useCase
  );
}

/** Compact block for the Inspector system prompt. */
export function formatPersonaForPrompt(persona: ClientPersona): string {
  if (!hasPersonaSignal(persona)) {
    return [
      "# Persona del visitante",
      "Todavía no se presentó. Primero entendé quién es y qué necesita; no asumas un arquetipo.",
    ].join("\n");
  }

  const lines = ["# Persona del visitante (solo lo que dijo o se infiere con claridad)"];
  if (persona.displayName) lines.push(`- Nombre: ${persona.displayName}`);
  if (persona.occupation) lines.push(`- Oficio / rol: ${persona.occupation}`);
  if (persona.categorySlug) lines.push(`- Categoría de interés: ${persona.categorySlug}`);
  if (persona.useCase) lines.push(`- Uso declarado: ${persona.useCase}`);
  lines.push(
    "Recomendá para ESTA persona. Cada producto debe decir por qué le sirve a ella, no en abstracto."
  );
  return lines.join("\n");
}
