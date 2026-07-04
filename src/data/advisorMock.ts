import type { AdvisorScenario } from "@/types/advisor";

export const advisorScenarios: AdvisorScenario[] = [
  {
    id: "pc-gamer-budget",
    label: "Quiero armar un PC gamer con presupuesto controlado",
    context: { uso: "Gaming en PC existente", presupuesto: "~$1.2M", prioridad: "Upgrade GPU" },
    messages: [
      {
        id: "m1",
        role: "user",
        content: "Tengo un PC de escritorio y quiero mejorarlo para jugar sin gastar una fortuna.",
      },
      {
        id: "m2",
        role: "advisor",
        content:
          "Antes de la GPU, validemos la fuente. Una GTX 1650 con fuente de 550W real puede ser el piso — no el techo — para gaming casual en 1080p. Te muestro el par que tiene sentido en el catálogo.",
        productIds: ["msi-gtx-1650", "unitec-fuente-550w"],
      },
    ],
  },
  {
    id: "webcam-home",
    label: "Necesito webcam para trabajar desde casa",
    context: { uso: "Home office", presupuesto: "$330K–$650K", prioridad: "Imagen vs precio" },
    messages: [
      {
        id: "m3",
        role: "user",
        content: "Trabajo remoto y necesito verse bien en videollamadas. No sé si pagar por 4K.",
      },
      {
        id: "m4",
        role: "advisor",
        content:
          "Para Zoom y Meet diarios, la C920s suele ser suficiente. La Brio solo tiene sentido si grabás contenido o la imagen es parte de tu trabajo. Te pongo las dos para que compares con criterio.",
        productIds: ["logitech-c920s-pro", "logitech-brio-4k"],
      },
    ],
  },
  {
    id: "laptop-gamer",
    label: "Busco portátil gamer sin pagar de más",
    context: { uso: "Gaming portátil", presupuesto: "~$6.5M", prioridad: "Rendimiento" },
    messages: [
      {
        id: "m5",
        role: "user",
        content: "Quiero un portátil para jugar en serio, pero no quiero comprar de más.",
      },
      {
        id: "m6",
        role: "advisor",
        content:
          "El Helios es el tope del catálogo — ancla de precio alto con sentido si el gaming es tu prioridad. Si solo jugás casual, probablemente estés pagando de más. Revisemos también monitor si ya tenés el portátil definido.",
        productIds: ["acer-predator-helios-300", "lg-ultragear-32gn650"],
      },
    ],
  },
  {
    id: "pos-business",
    label: "Monto mi negocio (POS / tickets)",
    context: { uso: "Comercio", presupuesto: "Flexible", prioridad: "Operación diaria" },
    messages: [
      {
        id: "m7",
        role: "user",
        content: "Necesito imprimir tickets en mi local, no documentos en casa.",
      },
      {
        id: "m8",
        role: "advisor",
        content:
          "La impresora térmica AT es para mostrador y POS — no es multifunción doméstica. Antes de cerrar, confirmemos compatibilidad con tu software de facturación.",
        productIds: ["at-impresora-termica-80mm"],
      },
    ],
  },
  {
    id: "first-gamer-setup",
    label: "Primer setup gamer económico",
    context: { uso: "Gaming entrada", presupuesto: "<$400K", prioridad: "Precio" },
    messages: [
      {
        id: "m9",
        role: "user",
        content: "Empiezo en gaming y tengo presupuesto ajustado para periféricos.",
      },
      {
        id: "m10",
        role: "advisor",
        content:
          "Podés arrancar con diadema Unitec o Kubite K-15 y un mouse Centrophorus si jugás en PC. Si el micrófono importa para trabajo, el salto al G332 se paga solo.",
        productIds: ["unitec-diadema-gamer", "red-dragon-centrophorus", "kubite-k15"],
      },
    ],
  },
  {
    id: "unsure-product",
    label: "No sé si este producto me sirve",
    context: { uso: "Por confirmar", presupuesto: "Por definir", prioridad: "Compatibilidad" },
    messages: [
      {
        id: "m11",
        role: "user",
        content: "Encontré un producto en el catálogo pero no sé si es el indicado para mí.",
      },
      {
        id: "m12",
        role: "advisor",
        content:
          "Contame para qué lo necesitás y con qué equipo lo usarías. Por ejemplo, el M190 es productividad — no gaming — y la GTX 1650 es upgrade condicionado a tu fuente. Te muestro opciones para comparar.",
        productIds: ["logitech-m190", "msi-gtx-1650"],
      },
    ],
  },
];

export const quickQuestions = advisorScenarios.map((s) => s.label);

export const budgetRanges = [
  { id: "low", label: "Hasta $200.000", max: 200000 },
  { id: "mid", label: "$200.000 – $500.000", min: 200000, max: 500000 },
  { id: "high", label: "$500.000 – $1.500.000", min: 500000, max: 1500000 },
  { id: "premium", label: "Más de $1.500.000", min: 1500000 },
] as const;
