import type { AdvisorMessage } from "@/types/advisor";

/** Mensajes de vista previa — sustituir cuando se conecte el chatbot real. */
export const chatbotPreviewMessages: AdvisorMessage[] = [
  {
    id: "welcome",
    role: "advisor",
    content:
      "Hola, soy Gadget. Cuéntame sobre lo que buscas, tu presupuesto o preferencias — te ayudaré a encontrar lo que necesitas.",
  },
  {
    id: "hint",
    role: "advisor",
    content:
      "Puedes preguntarme por portátiles para diseño, monitores, upgrades de RAM o comparar dos modelos concretos.",
  },
];

export const chatbotQuickPrompts = [
  "Portátil para diseño",
  "¿16GB o 32GB?",
  "Monitor para edición",
  "Comparar opciones",
] as const;
