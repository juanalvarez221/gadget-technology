import type { AdvisorMessage } from "@/types/advisor";

export type CapabilityId =
  | "Entender"
  | "Asesorar"
  | "Comparar"
  | "Filtrar"
  | "Complementar"
  | "Atender";

export interface CapabilityDemo {
  id: CapabilityId;
  situation: string;
  /** Vista previa de burbuja en las cards de la home */
  teaser: string;
  context?: {
    uso: string;
    presupuesto: string;
    prioridad: string;
  };
  messages: AdvisorMessage[];
}

export const capabilityDemos: CapabilityDemo[] = [
  {
    id: "Entender",
    situation: "Cliente sin criterio claro",
    teaser: "Antes de modelos: ¿software, horas y movilidad?",
    context: { uso: "Por definir", presupuesto: "Flexible", prioridad: "Entender necesidad" },
    messages: [
      {
        id: "e1",
        role: "user",
        content: "Necesito un portátil pero no sé por dónde empezar.",
      },
      {
        id: "e2",
        role: "advisor",
        content:
          "Antes de mostrarte modelos: ¿qué software usás, cuántas horas al día y si movilidad o pantalla grande importan más?",
      },
      {
        id: "e3",
        role: "user",
        content: "Illustrator y Figma, 6 horas diarias, lo llevo a reuniones.",
      },
      {
        id: "e4",
        role: "advisor",
        content:
          "Perfecto — diseño portátil con pantalla fiel al color y batería real. Ya tengo el perfil. Te filtro el catálogo.",
      },
    ],
  },
  {
    id: "Asesorar",
    situation: "Duda técnica concreta",
    teaser: "16GB alcanza hoy. 32GB te da margen a 2 años.",
    context: { uso: "Diseño gráfico", presupuesto: "~$4.5M", prioridad: "RAM y pantalla" },
    messages: [
      {
        id: "a1",
        role: "user",
        content: "¿16GB de RAM me alcanza para diseño en Illustrator?",
      },
      {
        id: "a2",
        role: "advisor",
        content:
          "Para Illustrator solo, sí. Si además usás Photoshop pesado o Figma con muchas pestañas, 32GB te evita cuellos de botella en 2 años.",
      },
    ],
  },
  {
    id: "Comparar",
    situation: "Dos modelos en duda",
    teaser: "C920s para meetings. Brio si grabás en 4K.",
    context: { uso: "Home office", presupuesto: "$330K–$650K", prioridad: "Imagen vs precio" },
    messages: [
      {
        id: "c1",
        role: "user",
        content: "¿Qué diferencia real hay entre la C920s y la Brio?",
      },
      {
        id: "c2",
        role: "advisor",
        content:
          "Misma marca, distinto uso: C920s para videollamadas diarias; Brio si grabás o necesitás 4K. Te las pongo lado a lado.",
        productIds: ["logitech-c920s-pro", "logitech-brio-4k"],
      },
    ],
  },
  {
    id: "Filtrar",
    situation: "Presupuesto y uso definidos",
    teaser: "Tope $5M: me quedo en RTX 4060 que rinde en 1080p.",
    context: { uso: "Gaming portátil", presupuesto: "Máx. $5M", prioridad: "Rendimiento" },
    messages: [
      {
        id: "f1",
        role: "user",
        content: "Portátil gamer, máximo $5 millones.",
      },
      {
        id: "f2",
        role: "advisor",
        content:
          "Con ese tope descarto el Helios y me quedo en opciones con RTX 4060 que sí rinden en 1080p — sin pagar de más.",
        productIds: ["acer-predator-helios-300"],
      },
    ],
  },
  {
    id: "Complementar",
    situation: "Compra principal cerrada",
    teaser: "Monitor 144Hz + mouse de baja latencia cierran el setup.",
    context: { uso: "Gaming", presupuesto: "Complementos", prioridad: "Setup completo" },
    messages: [
      {
        id: "p1",
        role: "user",
        content: "Ya elegí el portátil Acer. ¿Qué más necesito?",
      },
      {
        id: "p2",
        role: "advisor",
        content:
          "Para gaming serio: monitor 144Hz y mouse de baja latencia. La diadema puede esperar si ya tenés auriculares.",
        productIds: ["lg-ultragear-32gn650", "red-dragon-centrophorus"],
      },
    ],
  },
  {
    id: "Atender",
    situation: "Consulta post-venta",
    teaser: "Envío con seguimiento y garantía del fabricante.",
    messages: [
      {
        id: "t1",
        role: "user",
        content: "¿Cuánto tarda el envío a Medellín y tienen garantía?",
      },
      {
        id: "t2",
        role: "advisor",
        content:
          "Envío nacional con seguimiento. Todos los equipos incluyen garantía del fabricante — te confirmo plazos según tu pedido.",
      },
      {
        id: "t3",
        role: "user",
        content: "¿Puedo pagar en cuotas?",
      },
      {
        id: "t4",
        role: "advisor",
        content:
          "Sí, según el medio de pago disponible en checkout. Si querés, te guío paso a paso antes de cerrar.",
      },
    ],
  },
];

export function getCapabilityDemo(id: CapabilityId): CapabilityDemo {
  return capabilityDemos.find((d) => d.id === id) ?? capabilityDemos[0];
}
