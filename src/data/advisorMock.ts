import type { AdvisorScenario } from "@/types/advisor";

export const advisorScenarios: AdvisorScenario[] = [
  {
    id: "budget",
    label: "Tengo presupuesto limitado",
    context: { uso: "General", presupuesto: "Controlado", prioridad: "Precio" },
    messages: [
      {
        id: "m1",
        role: "user",
        content: "Tengo presupuesto limitado y no quiero pagar de más por algo que no necesito.",
      },
      {
        id: "m2",
        role: "advisor",
        content:
          "Tiene sentido. Antes de mirar lo más barato, definamos para qué lo vas a usar. Así evitamos comprar algo económico que no aguante tu rutina. Te muestro opciones con buen equilibrio precio-uso.",
        productIds: ["2", "5", "16"],
      },
    ],
  },
  {
    id: "laptop-study",
    label: "Necesito un portátil para estudiar",
    context: { uso: "Estudio + trabajo", presupuesto: "~$2.2M", prioridad: "Multitarea" },
    messages: [
      {
        id: "m3",
        role: "user",
        content:
          "Necesito un portátil para estudiar, hacer trabajos y usar varias pestañas al mismo tiempo.",
      },
      {
        id: "m4",
        role: "advisor",
        content:
          "Para ese uso no necesitas pagar por una máquina gamer. Te conviene priorizar memoria RAM, almacenamiento rápido y una pantalla cómoda. Te muestro opciones equilibradas para estudiar y trabajar sin subir demasiado el presupuesto.",
        productIds: ["2", "16"],
      },
    ],
  },
  {
    id: "setup-budget",
    label: "Quiero mejorar mi setup",
    context: { uso: "Escritorio", presupuesto: "Flexible", prioridad: "Comodidad" },
    messages: [
      {
        id: "m5",
        role: "user",
        content: "Quiero mejorar mi escritorio sin gastar una fortuna.",
      },
      {
        id: "m6",
        role: "advisor",
        content:
          "Un kit coherente suele ahorrarte tiempo y errores de compatibilidad. También un mouse cómodo y una webcam decente cambian mucho el día a día sin requerir un portátil nuevo.",
        productIds: ["16", "7", "5"],
      },
    ],
  },
  {
    id: "monitor-gaming",
    label: "Busco monitor para gaming",
    context: { uso: "Gaming + trabajo", presupuesto: "~$1.3M", prioridad: "Fluidez" },
    messages: [
      {
        id: "m7",
        role: "user",
        content: "Busco un monitor para gaming, pero también lo usaría para trabajar.",
      },
      {
        id: "m8",
        role: "advisor",
        content:
          "Buscaría equilibrio entre tasa de refresco, tamaño y comodidad visual. Si solo eliges por precio puedes terminar con una pantalla que no se sienta fluida al jugar o incómoda para jornadas largas.",
        productIds: ["3"],
      },
    ],
  },
  {
    id: "compatibility",
    label: "No sé si este producto me sirve",
    context: { uso: "Por confirmar", presupuesto: "Por definir", prioridad: "Compatibilidad" },
    messages: [
      {
        id: "m9",
        role: "user",
        content: "Encontré un producto en el catálogo pero no sé si es el indicado para mí.",
      },
      {
        id: "m10",
        role: "advisor",
        content:
          "Cuéntame para qué lo necesitas y con qué equipo lo usarías. Así lo comparamos con otras opciones del catálogo y vemos si realmente encaja o si hay algo más sensato.",
        productIds: ["13", "2"],
      },
    ],
  },
  {
    id: "compare",
    label: "Quiero comparar dos opciones",
    context: { uso: "Comparación", presupuesto: "Similar", prioridad: "Decisión" },
    messages: [
      {
        id: "m11",
        role: "user",
        content: "Estoy entre dos productos y no logro decidir cuál me conviene más.",
      },
      {
        id: "m12",
        role: "advisor",
        content:
          "Perfecto, ese es el momento ideal para comparar. No se trata de cuál es mejor en abstracto, sino cuál encaja con tu uso, presupuesto y cuánto la vas a exigir. Te muestro las diferencias clave.",
        productIds: ["4", "5"],
      },
    ],
  },
];

export const quickQuestions = advisorScenarios.map((s) => s.label);

export const budgetRanges = [
  { id: "low", label: "Hasta $500.000", max: 500000 },
  { id: "mid", label: "$500.000 – $1.500.000", min: 500000, max: 1500000 },
  { id: "high", label: "$1.500.000 – $3.000.000", min: 1500000, max: 3000000 },
  { id: "premium", label: "Más de $3.000.000", min: 3000000 },
] as const;
