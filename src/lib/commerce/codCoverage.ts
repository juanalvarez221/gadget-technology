/**
 * Cobertura de pago contraentrega (COD).
 * Solo Valle de Aburrá. municipios habilitados explícitamente.
 * Módulo puro: seguro en cliente y servidor.
 */

export const COD_VALLE_ABURRA_CITIES = [
  "medellin",
  "itagui",
  "envigado",
  "bello",
  "sabaneta",
  "caldas",
  "copacabana",
] as const;

/** Etiquetas para UI / legales (con tilde donde aplica). */
export const COD_VALLE_ABURRA_CITY_LABELS = [
  "Medellín",
  "Itagüí",
  "Envigado",
  "Bello",
  "Sabaneta",
  "Caldas",
  "Copacabana",
] as const;

export function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isAntioquiaRegion(region: string): boolean {
  const r = normalizePlaceName(region);
  if (!r) return false;
  return (
    r === "antioquia" ||
    r.includes("antioquia") ||
    r.includes("valle de aburra") ||
    r.includes("area metropolitana")
  );
}

function isCodCity(city: string): boolean {
  const c = normalizePlaceName(city);
  if (!c) return false;
  return COD_VALLE_ABURRA_CITIES.some(
    (allowed) =>
      c === allowed ||
      c.startsWith(`${allowed} `) ||
      c.endsWith(` ${allowed}`)
  );
}

/**
 * Contraentrega solo en Colombia + Antioquia + municipios del Valle de Aburrá listados.
 */
export function isCodEligibleLocation(input: {
  countryCode?: string | null;
  region: string;
  city: string;
}): boolean {
  const country = (input.countryCode ?? "CO").trim().toUpperCase();
  if (country && country !== "CO") return false;
  if (!isAntioquiaRegion(input.region)) return false;
  return isCodCity(input.city);
}

export const COD_COVERAGE_HINT =
  "Contraentrega solo en el Valle de Aburrá: Medellín, Itagüí, Envigado, Bello, Sabaneta, Caldas y Copacabana.";
