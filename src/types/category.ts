export interface Category {
  id: string;
  name: string;
  description: string;
  insight: string;
  icon: string;
  slug: string;
  /** Portada en reposo. `/categories/{slug}-black.png` */
  coverImage?: string;
  /** Portada hover. estudio naranja `/categories/{slug}-yellow.png` */
  coverImageHover?: string;
}
