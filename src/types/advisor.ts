export interface AdvisorMessage {
  id: string;
  role: "user" | "advisor";
  content: string;
  productIds?: string[];
}

export interface AdvisorScenario {
  id: string;
  label: string;
  context?: {
    uso: string;
    presupuesto: string;
    prioridad: string;
  };
  messages: AdvisorMessage[];
}
