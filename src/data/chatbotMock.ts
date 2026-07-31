import type { AdvisorMessage } from "@/types/advisor";

/** Mensaje inicial del Inspector al abrir el chat. */
export const chatbotWelcomeMessage: AdvisorMessage = {
  id: "welcome",
  role: "advisor",
  content:
    "Hola. Soy el Inspector de Gadget Technology.\n\nTe ayudo a elegir el equipo correcto según tu uso y presupuesto, con el catálogo de la tienda.\n\n¿Qué estás buscando?",
};

export { formatChatTime } from "@/lib/inspectorEngine";
