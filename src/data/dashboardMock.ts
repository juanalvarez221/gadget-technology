/** Vista conceptual — preparada para panel administrativo real */
export const dashboardMetrics = [
  {
    label: "Productos en catálogo",
    value: 16,
    description: "Publicados y visibles para clientes",
    trend: "+3 incorporados esta semana",
  },
  {
    label: "Consultas de asesoría",
    value: 47,
    description: "Clientes pidiendo orientación antes de comprar",
    trend: "+12% vs. semana anterior",
  },
  {
    label: "Leads comerciales",
    value: 23,
    description: "Contactos desde web y WhatsApp",
    trend: "8 sin seguimiento",
  },
  {
    label: "Pedidos en curso",
    value: 18,
    description: "Vista simulada del flujo de ventas",
    trend: "5 pendientes de confirmación",
  },
] as const;

export const topConsultedProducts = [
  { name: "Portátil Lenovo IdeaPad", views: 342, category: "Portátiles" },
  { name: "Monitor LG UltraGear 27", views: 218, category: "Monitores" },
  { name: "RTX 4060 8GB", views: 195, category: "Componentes" },
  { name: "Kit Setup Oficina", views: 167, category: "Accesorios" },
  { name: "Webcam Logitech C920", views: 143, category: "Accesorios" },
];

export const categoryViews = [
  { category: "Portátiles", views: 1240, percentage: 28 },
  { category: "Gaming", views: 890, percentage: 20 },
  { category: "Accesorios", views: 760, percentage: 17 },
  { category: "Monitores", views: 620, percentage: 14 },
  { category: "Componentes", views: 480, percentage: 11 },
  { category: "Consolas", views: 450, percentage: 10 },
];

export const recentOrders = [
  { id: "GT-1042", customer: "María G.", product: "Portátil Lenovo IdeaPad", amount: 2199000, status: "confirmado" as const, date: "Hoy, 10:32" },
  { id: "GT-1041", customer: "Carlos R.", product: "Monitor LG UltraGear", amount: 1299000, status: "pendiente" as const, date: "Hoy, 09:15" },
  { id: "GT-1040", customer: "Ana P.", product: "Kit Setup Oficina", amount: 899000, status: "enviado" as const, date: "Ayer" },
  { id: "GT-1039", customer: "Jorge M.", product: "RTX 4060 8GB", amount: 1899000, status: "entregado" as const, date: "Ayer" },
  { id: "GT-1038", customer: "Laura S.", product: "Mouse Logitech M650", amount: 159000, status: "confirmado" as const, date: "24 Jun" },
];

export const conversations = [
  { id: "c1", customer: "Pedro L.", topic: "Portátil para estudio", lastMessage: "¿Tiene garantía extendida?", channel: "whatsapp" as const, time: "Hace 5 min" },
  { id: "c2", customer: "Diana V.", topic: "Comparar monitores", lastMessage: "Me interesa el LG UltraGear", channel: "asesoría" as const, time: "Hace 18 min" },
  { id: "c3", customer: "Ricardo T.", topic: "GPU compatible", lastMessage: "Mi fuente es de 500W", channel: "web" as const, time: "Hace 1 h" },
  { id: "c4", customer: "Sofía N.", topic: "Regalo tecnológico", lastMessage: "Presupuesto hasta 2 millones", channel: "whatsapp" as const, time: "Hace 2 h" },
];

export const inventoryAlerts = [
  { id: "i1", product: "Nintendo Switch OLED", stock: 4, threshold: 5 },
  { id: "i2", product: "RTX 4060 8GB", stock: 5, threshold: 6 },
  { id: "i3", product: "Webcam Logitech Brio 4K", stock: 6, threshold: 8 },
  { id: "i4", product: "Teclado Keychron K2", stock: 9, threshold: 10 },
];

export const catalogAlerts = [
  "3 productos necesitan reposición de inventario",
  "Consolas: alta demanda con poco stock disponible",
  "2 productos pendientes de foto optimizada para móvil",
];

export const advisorRecommendations = [
  { product: "Portátil Lenovo IdeaPad", times: 28, reason: "Estudio y trabajo" },
  { product: "Kit Setup Oficina", times: 19, reason: "Presupuesto controlado" },
  { product: "Webcam C920 HD", times: 15, reason: "Videollamadas" },
];

export const dashboardValueProps = [
  {
    title: "Vender con más contexto",
    description: "Sabes qué productos consultan más y por qué motivo, no solo cuántos visitaron una página.",
  },
  {
    title: "No perder oportunidades",
    description: "Leads, conversaciones y solicitudes de asesoría visibles en un solo lugar.",
  },
  {
    title: "Controlar inventario a tiempo",
    description: "Alertas de stock bajo antes de que un cliente encuentre un producto agotado.",
  },
];
