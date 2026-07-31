import type { InspectorChatTurn } from "@/lib/inspectorAi";

export const fixtureInspectorTurns: InspectorChatTurn[] = [
  {
    role: "user",
    content: "Busco un portátil para jugar en 1080p con tope de 5 millones",
  },
  {
    role: "advisor",
    content: "Perfecto. Filtramos gaming 1080p bajo 5.000.000 COP.",
  },
  {
    role: "user",
    content: "También necesito un monitor que aproveche los Hz",
  },
];

export const fixtureBudgetQuery =
  "Quiero un PC de oficina por menos de 2500000 pesos en Medellín";
