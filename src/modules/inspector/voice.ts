/**
 * Voz y presentación del Inspector: copy digerible, humano y profesional.
 * Se aplica a LLM y motor local para que el tono no dependa del origen.
 */

const ROBOTIC_OPENERS =
  /^(interpret[eé]\s+tu\s+consulta\s+sobre\s+el\s+cat[aá]logo[^.]*\.\s*)/i;

const COLD_FILLERS =
  /\b(de acuerdo a (?:lo|su) (?:solicitado|requerimiento)|conforme a su consulta|procedo a (?:recomendar|indicar)|a continuaci[oó]n (?:le|te) (?:presento|detallo))\b/gi;

/** Etiquetas suaves que el chat puede resaltar sin verse como formulario. */
export const VOICE_LABEL_RE =
  /^(Para tu caso|Mi recomendaci[oó]n|Alternativa|Si prefer[ií]s|Siguiente paso|En resumen|Importante)[:：]\s*/i;

/**
 * Normaliza el texto del asesor: aire entre ideas, sin jerga fría ni muro de texto.
 */
export function polishAdvisorContent(content: string): string {
  let next = content.replace(/\r\n/g, "\n").trim();
  if (!next) return next;

  next = next.replace(ROBOTIC_OPENERS, "");
  next = next.replace(COLD_FILLERS, "");

  // Guiones tipográficos → pausa natural (el bubble ya limpia residuales).
  next = next.replace(/\s+[—–]\s+/g, ". ");

  // Separar bloques densos "1. ..." si vinieron pegados en un solo párrafo.
  next = next.replace(/([.!?])\s+(\d+[\.)]\s+)/g, "$1\n\n$2");

  // Si hay viñetas pegadas al párrafo anterior sin aire, dar espacio.
  next = next.replace(/([^\n])\n([•\-\*]|\d+[\.)]\s+)/g, "$1\n\n$2");

  // Colapsar espacios y saltos excesivos.
  next = next
    .split(/\n/)
    .map((line) => line.replace(/[ \t]{2,}/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();

  // Evitar punto duplicado tras limpiezas.
  next = next.replace(/\.\s*\./g, ".").replace(/\s+([,;:!?])/g, "$1");

  return next.trim();
}

/**
 * Arma un mensaje de asesoría corto cuando ya hay tarjetas de producto en la UI.
 * No repite nombre · precio · specs (eso vive en las cards).
 */
export function buildCardAwareAdvice(input: {
  mirror: string;
  whyPrimary: string;
  altTradeoff?: string | null;
  closing: string;
}): string {
  const parts = [
    input.mirror.trim(),
    input.whyPrimary.trim(),
    input.altTradeoff?.trim() || null,
    input.closing.trim(),
  ].filter((p): p is string => Boolean(p && p.length > 0));

  return polishAdvisorContent(parts.join("\n\n"));
}
