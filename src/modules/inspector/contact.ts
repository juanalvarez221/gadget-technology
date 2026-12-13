/**
 * Canal humano + punto físico. Datos de tienda, no del catálogo.
 */
import { inferClientPersona } from "@/modules/inspector/persona";
import { extractBudgetRange } from "@/lib/inspectorBudget";
import { formatMoney } from "@/lib/formatMoney";
import { formatBusinessStorefrontLine } from "@/lib/seo/business";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export type StoreContactKind = "whatsapp" | "store" | "channels";

const WHATSAPP_CHANNEL =
  /\b(whats?app|wa\.me|canales?\s+de\s+atenci[oó]n|n[uú]mero\s+de\s+(la\s+)?tienda|l[ií]nea\s+de\s+atenci[oó]n|escribirles|escribirles|contactarlos|contactarles)\b/i;

const STORE_VISIT =
  /\b(punto\s+f[ií]sico|tienda\s+f[ií]sica|local\s+f[ií]sico|sucursal|d[oó]nde\s+quedan|donde\s+quedan|d[oó]nde\s+est[aá]n|donde\s+estan|d[oó]nde\s+queda\s+la\s+tienda|direcci[oó]n|ir\s+a\s+la\s+tienda|visitar(los|les)?|presencial|cc\s+monterrey|puedo\s+pasar|puedo\s+ir)\b/i;

export function detectStoreContactKind(text: string): StoreContactKind | null {
  const t = text.trim();
  if (!t) return null;
  const wantsWa = WHATSAPP_CHANNEL.test(t);
  const wantsStore = STORE_VISIT.test(t);
  if (wantsWa && wantsStore) return "channels";
  if (wantsWa) return "whatsapp";
  if (wantsStore) return "store";
  if (/\b(c[oó]mo\s+(los|les)\s+contacto|c[oó]mo\s+los\s+ubico|c[oó]mo\s+hablar\s+con\s+(un\s+)?humano)\b/i.test(t)) {
    return "channels";
  }
  return null;
}

function conversationNeedSummary(userTexts: string[]): string {
  const blob = userTexts.map((t) => t.trim()).filter(Boolean).join(" ");
  if (!blob) return "Consulta desde el Inspector en la web.";
  const persona = inferClientPersona(blob);
  const budget = extractBudgetRange(blob);

  const bits: string[] = [];
  if (persona.occupation) bits.push(`Rol: ${persona.occupation}.`);
  if (persona.useCase) bits.push(`Uso: ${persona.useCase}.`);
  if (persona.categorySlug) bits.push(`Categoría: ${persona.categorySlug}.`);
  if (budget) {
    bits.push(
      budget.min != null
        ? `Presupuesto: ${formatMoney(budget.min)} a ${formatMoney(budget.max)}.`
        : `Tope: ${formatMoney(budget.max)}.`
    );
  }

  const last = userTexts[userTexts.length - 1]?.trim();
  if (last) bits.push(`Último mensaje: ${last.slice(0, 220)}`);

  const summary = bits.join(" ").trim();
  return summary.slice(0, 500) || blob.slice(0, 500);
}

export function buildInspectorWhatsAppUrl(input: {
  userTexts: string[];
  productNames?: string[];
  reasonLabel?: string;
  reason?: string;
}): string {
  return buildWhatsAppUrl({
    type: "inspector-handoff",
    reasonLabel: input.reasonLabel ?? "Consulta desde el Inspector",
    reason: input.reason,
    summary: conversationNeedSummary(input.userTexts),
    productNames: input.productNames,
  });
}

export function storefrontReply(kind: StoreContactKind, waUrl: string): string {
  const place = formatBusinessStorefrontLine();

  if (kind === "store") {
    return [
      `Sí. Tenemos punto físico en ${place}`,
      "Podés pasar a ver equipos, confirmar stock y cerrar la compra con asesoría en el local.",
      `Si preferís escribirnos antes: ${waUrl}`,
    ].join("\n\n");
  }

  if (kind === "whatsapp") {
    return [
      "Claro. Te dejo el WhatsApp directo del equipo, con el contexto de lo que venís buscando para que no tengas que repetir el caso:",
      waUrl,
      `También estamos en ${place} si querés pasar.`,
    ].join("\n\n");
  }

  return [
    "Estos son los canales:",
    `WhatsApp (con el contexto de tu consulta): ${waUrl}`,
    `Punto físico: ${place}`,
    "Elegí el que te quede más cómodo; el equipo retoma desde donde lo dejamos acá.",
  ].join("\n\n");
}
