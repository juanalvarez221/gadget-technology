import type { AdvisorMessage } from "@/types/advisor";

/** Mensaje inicial del Inspector al abrir el chat. */
export const chatbotWelcomeMessage: AdvisorMessage = {
  id: "welcome",
  role: "advisor",
  content:
    "Hola. Soy el Inspector de Gadget Technology.\n\nAntes de recomendarte algo, me gusta entender qué querés lograr con el equipo (estudio, trabajo, diseño, juegos o tu negocio) y con qué presupuesto te sentís cómodo.\n\nContame un poco tu caso cuando quieras.",
};

export { formatChatTime } from "@/lib/chatTime";
