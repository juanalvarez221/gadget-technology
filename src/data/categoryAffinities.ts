import type { Product } from "@/data/products";

/**
 * Afinidades entre categorías. config de dominio, no lógica de UI.
 * En producción puede vivir en CMS / tabla `category_affinities`.
 */
export const CATEGORY_AFFINITIES: Partial<
  Record<
    Product["category"],
    Array<{ category: Product["category"]; reason: string }>
  >
> = {
  portatiles: [
    { category: "monitores", reason: "Amplía el escritorio y aprovecha mejor la GPU" },
    { category: "audio", reason: "Audio con micrófono para juego o llamadas" },
    { category: "mouses", reason: "Periférico que completa el setup portátil" },
  ],
  monitores: [
    { category: "portatiles", reason: "Equipos que justifican resolución y refresco" },
    { category: "componentes", reason: "GPU o fuente para alimentar pantallas exigentes" },
    { category: "mouses", reason: "Control preciso frente a un panel grande" },
  ],
  componentes: [
    { category: "monitores", reason: "Panel acorde al rendimiento de la pieza" },
    { category: "audio", reason: "Complemento de setup gaming o trabajo" },
  ],
  webcams: [
    { category: "audio", reason: "Imagen limpia + audio claro en videollamadas" },
    { category: "mouses", reason: "Periféricos de productividad en el mismo escritorio" },
  ],
  audio: [
    { category: "webcams", reason: "Imagen a la altura del audio en reuniones o streams" },
    { category: "mouses", reason: "Control cómodo para el mismo uso diario" },
    { category: "portatiles", reason: "Equipos donde suele usarse esta diadema" },
  ],
  mouses: [
    { category: "audio", reason: "Mismo perfil de setup (gaming u oficina)" },
    { category: "webcams", reason: "Home office: cámara + mouse del día a día" },
    { category: "portatiles", reason: "Portátiles con los que suele usarse" },
  ],
  tablets: [
    { category: "audio", reason: "Audio claro para clases o llamadas con la tablet" },
    { category: "mouses", reason: "Si usás teclado/mouse en escritorio con la tablet" },
  ],
  teclados: [
    { category: "mouses", reason: "El par natural de un combo de escritorio" },
    { category: "portatiles", reason: "Teclado externo para el portátil" },
  ],
  energia: [
    { category: "componentes", reason: "PC de escritorio que hay que proteger" },
    { category: "impresion", reason: "POS y caja también piden regulación" },
  ],
  redes: [
    { category: "portatiles", reason: "Dongle para el equipo que no trajo el puerto" },
  ],
  accesorios: [
    { category: "portatiles", reason: "Funda o base según pulgadas del equipo" },
  ],
  impresion: [],
};
