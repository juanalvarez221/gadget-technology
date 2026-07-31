/** Gradientes de respaldo hasta que exista la portada real */
export const CATEGORY_COVER_GRADIENTS: Record<string, string> = {
  portatiles:
    "linear-gradient(145deg, rgba(245,196,0,0.18) 0%, rgba(15,15,17,0.95) 45%, rgba(8,8,9,1) 100%)",
  reacondicionados:
    "linear-gradient(145deg, rgba(120,160,140,0.2) 0%, rgba(18,22,20,0.94) 48%, rgba(8,8,9,1) 100%)",
  tablets:
    "linear-gradient(150deg, rgba(245,196,0,0.14) 0%, rgba(28,28,36,0.9) 50%, rgba(8,8,9,1) 100%)",
  monitores:
    "linear-gradient(160deg, rgba(199,201,209,0.14) 0%, rgba(22,22,26,0.92) 50%, rgba(8,8,9,1) 100%)",
  componentes:
    "linear-gradient(135deg, rgba(245,196,0,0.12) 0%, rgba(37,37,48,0.9) 40%, rgba(8,8,9,1) 100%)",
  webcams:
    "linear-gradient(155deg, rgba(245,196,0,0.1) 0%, rgba(30,30,36,0.88) 55%, rgba(8,8,9,1) 100%)",
  audio:
    "linear-gradient(140deg, rgba(199,201,209,0.12) 0%, rgba(18,18,26,0.9) 50%, rgba(8,8,9,1) 100%)",
  mouses:
    "linear-gradient(150deg, rgba(245,196,0,0.14) 0%, rgba(25,25,30,0.9) 48%, rgba(8,8,9,1) 100%)",
  impresion:
    "linear-gradient(145deg, rgba(196,155,0,0.16) 0%, rgba(22,22,26,0.92) 52%, rgba(8,8,9,1) 100%)",
};

export function getCategoryGradient(slug: string): string {
  return CATEGORY_COVER_GRADIENTS[slug] ?? CATEGORY_COVER_GRADIENTS.portatiles;
}

/** Calidad máxima — portadas hero en mosaico (soporta assets 4K) */
export const CATEGORY_COVER_QUALITY = 100;

/** Tamaños responsive según piezas del mosaico (grandes y medianas) */
export function getCategoryCoverSizes(slug?: string): string {
  const featured = slug === "portatiles" || slug === "monitores" || slug === "componentes";
  if (featured) {
    return "(max-width: 768px) 42vw, (max-width: 1280px) 28vw, (max-width: 2560px) 24vw, 22vw";
  }
  return "(max-width: 768px) 28vw, (max-width: 1280px) 18vw, (max-width: 2560px) 16vw, 14vw";
}

export function getCategoryCoverPath(slug: string, tone: "black" | "yellow" = "black"): string {
  return `/categories/${slug}-${tone}.png`;
}
