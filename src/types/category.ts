export interface Category {
  id: string;
  name: string;
  description: string;
  insight: string;
  icon: string;
  slug: string;
  /** Portada del mosaico — ej. /categories/portatiles-black.png */
  coverImage?: string;
  /** Variante hover cuando conviene alternar con el fondo de la sección */
  coverImageHover?: string;
}
