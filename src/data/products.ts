import type { Product } from "@/types/product";

/**
 * Mock catalog — Fase 2+: reemplazar con fetch a MedusaJS / Supabase
 */
export const products: Product[] = [
  {
    id: "1",
    slug: "portatil-gamer-acer-predator-mock",
    name: "Portátil Gamer Acer Predator Helios",
    brand: "Acer",
    category: "portatiles",
    price: 4899000,
    oldPrice: 5299000,
    stock: 8,
    rating: 4.7,
    badges: ["Ideal para gaming", "Disponible"],
    description:
      "Equipo pensado para quienes necesitan rendimiento gráfico serio sin renunciar a portabilidad razonable. Funciona bien para gaming en 1080p, edición ligera y multitarea exigente.",
    shortTip: "Rendimiento equilibrado para gaming casual.",
    specs: {
      Procesador: "Intel Core i7 13ª gen",
      GPU: "NVIDIA RTX 4060 8GB",
      RAM: "16GB DDR5",
      Almacenamiento: "512GB SSD NVMe",
      Pantalla: '15.6" FHD 144Hz',
      Peso: "2.3 kg",
    },
    useCases: ["Gaming competitivo", "Streaming", "Edición de video ligera"],
    pros: ["Buena tasa de refresco", "GPU dedicada actual", "Refrigeración eficiente"],
    considerations: ["Batería limitada en sesiones intensas", "Peso superior a un portátil de oficina"],
    advisorReason:
      "Lo recomendaría si buscas potencia real para jugar y no te importa un equipo más robusto. No es la opción más liviana para solo estudiar.",
    image: "/products/laptop-gamer.jpg",
    colorAccent: "#2F80FF",
    recommendedUse: "Gaming y creación de contenido",
    mainFeature: "RTX 4060 con pantalla 144Hz",
    bestFor: "Gamers que priorizan fluidez y gráficos",
  },
  {
    id: "2",
    slug: "portatil-estudio-lenovo-ideapad-mock",
    name: "Portátil Lenovo IdeaPad para Estudio",
    brand: "Lenovo",
    category: "portatiles",
    price: 2199000,
    stock: 14,
    rating: 4.5,
    badges: ["Mejor calidad/precio", "Disponible"],
    description:
      "Una opción equilibrada para quienes necesitan rendimiento diario sin convertir su compra en una inversión excesiva. Funciona bien para estudio, oficina, navegación, videollamadas y multitarea moderada.",
    shortTip: "Buena opción para setups de estudio.",
    specs: {
      Procesador: "AMD Ryzen 5",
      RAM: "16GB DDR4",
      Almacenamiento: "512GB SSD",
      Pantalla: '15.6" FHD antirreflejo',
      Peso: "1.7 kg",
      Batería: "Hasta 8 horas",
    },
    useCases: ["Universidad", "Trabajo remoto", "Videollamadas", "Office y navegación"],
    pros: ["Buen equilibrio precio-rendimiento", "Ligero para transportar", "RAM suficiente para multitarea"],
    considerations: ["No apto para gaming exigente", "Pantalla estándar sin alta frecuencia"],
    advisorReason:
      "Lo recomendaría si buscas una compra práctica, con buen equilibrio entre precio y uso real. No es la opción más potente del catálogo, pero sí una de las más sensatas para el día a día.",
    image: "/products/laptop-study.jpg",
    colorAccent: "#00E5FF",
    recommendedUse: "Estudio y trabajo diario",
    mainFeature: "16GB RAM y SSD rápido",
    bestFor: "Estudiantes y profesionales que usan varias pestañas",
  },
  {
    id: "3",
    slug: "monitor-gaming-lg-ultragear-mock",
    name: "Monitor Gaming LG UltraGear 27",
    brand: "LG",
    category: "monitores",
    price: 1299000,
    oldPrice: 1499000,
    stock: 11,
    rating: 4.6,
    badges: ["Ideal para gaming", "Disponible"],
    description:
      "Pantalla diseñada para quienes notan la diferencia entre 60Hz y 144Hz. Ofrece buena respuesta en juegos y comodidad visual para jornadas largas de trabajo.",
    shortTip: "Pensado para sesiones largas de trabajo y juego.",
    specs: {
      Tamaño: '27" QHD',
      Resolución: "2560 x 1440",
      Frecuencia: "165Hz",
      "Tiempo de respuesta": "1ms GtG",
      Panel: "IPS",
      Conectividad: "HDMI, DisplayPort",
    },
    useCases: ["Gaming", "Diseño", "Programación", "Uso híbrido trabajo-juego"],
    pros: ["Alta frecuencia de refresco", "Buena nitidez en QHD", "Versátil para trabajo y juego"],
    considerations: ["Requiere GPU decente para QHD en juegos exigentes"],
    advisorReason:
      "Tiene sentido si divides tiempo entre jugar y trabajar. Si solo juegas ocasionalmente, podrías priorizar tamaño o presupuesto.",
    image: "/products/monitor-gaming.jpg",
    colorAccent: "#8B5CF6",
    recommendedUse: "Gaming y trabajo híbrido",
    mainFeature: "165Hz en resolución QHD",
    bestFor: "Quien busca fluidez sin sacrificar claridad visual",
  },
  {
    id: "4",
    slug: "webcam-logitech-brio-mock",
    name: "Cámara Web Logitech Brio 4K",
    brand: "Logitech",
    category: "accesorios",
    price: 749000,
    stock: 6,
    rating: 4.8,
    badges: ["Recomendado", "Disponible"],
    description:
      "Webcam premium para reuniones, streaming y creación de contenido donde la imagen importa. Buena opción si tu trabajo depende de verte nítido y profesional.",
    shortTip: "Ideal si priorizas calidad de imagen en videollamadas.",
    specs: {
      Resolución: "4K / 1080p optimizado",
      "Campo de visión": "90° ajustable",
      Enfoque: "Autofocus HDR",
      Micrófono: "Estéreo dual integrado",
      Montaje: "Clip universal y trípode",
    },
    useCases: ["Reuniones ejecutivas", "Streaming", "Clases online", "Creación de contenido"],
    pros: ["Excelente calidad de imagen", "HDR y autofocus confiable", "Marca reconocida"],
    considerations: ["Precio superior a opciones básicas", "4K exige buen ancho de banda"],
    advisorReason:
      "Vale la pena si tu imagen profesional es parte de tu trabajo. Para uso ocasional, una C920 puede ser más que suficiente.",
    image: "/products/webcam-brio.jpg",
    colorAccent: "#FFD166",
    recommendedUse: "Videollamadas profesionales",
    mainFeature: "4K con HDR y autofocus",
    bestFor: "Profesionales y creadores de contenido",
  },
  {
    id: "5",
    slug: "webcam-logitech-c920-mock",
    name: "Cámara Web Logitech C920 HD",
    brand: "Logitech",
    category: "accesorios",
    price: 289000,
    stock: 22,
    rating: 4.4,
    badges: ["Mejor calidad/precio", "Disponible"],
    description:
      "Opción confiable y probada para videollamadas diarias, clases y reuniones sin pagar por funciones que quizá no uses.",
    shortTip: "Una alternativa práctica para uso diario.",
    specs: {
      Resolución: "1080p a 30fps",
      "Campo de visión": "78°",
      Enfoque: "Autofocus",
      Micrófono: "Estéreo dual",
      Compatibilidad: "USB plug and play",
    },
    useCases: ["Home office", "Clases virtuales", "Reuniones cotidianas"],
    pros: ["Precio accesible", "Fácil de configurar", "Calidad suficiente para la mayoría"],
    considerations: ["No es 4K", "Poca diferencia vs. cámara de portátil reciente"],
    advisorReason:
      "Es la compra sensata si necesitas mejorar tu imagen sin inflar el presupuesto. Para streaming serio, miraría opciones superiores.",
    image: "/products/webcam-c920.jpg",
    colorAccent: "#38F8A5",
    recommendedUse: "Videollamadas cotidianas",
    mainFeature: "1080p confiable y económico",
    bestFor: "Uso diario en oficina o estudio",
  },
  {
    id: "6",
    slug: "mouse-gamer-redragon-mock",
    name: "Mouse Gamer Redragon Cobra",
    brand: "Redragon",
    category: "gaming",
    price: 89000,
    stock: 35,
    rating: 4.3,
    badges: ["Disponible"],
    description:
      "Periférico accesible con sensor decente y diseño ergonómico para sesiones de juego sin gastar de más.",
    shortTip: "Conveniente si priorizas compatibilidad y precio.",
    specs: {
      Sensor: "Óptico 12400 DPI",
      Botones: "7 programables",
      Iluminación: "RGB personalizable",
      Conexión: "USB cableado",
      Peso: "Ajustable con pesas",
    },
    useCases: ["Gaming casual", "FPS", "MOBA", "Uso general"],
    pros: ["Muy buen precio", "DPI alto", "Ergonómico para diestros"],
    considerations: ["Cableado", "Software básico"],
    advisorReason:
      "Funciona bien como primer mouse gamer o reemplazo económico. Si juegas competitivo a diario, conviene invertir un poco más.",
    image: "/products/mouse-redragon.jpg",
    colorAccent: "#F87171",
    recommendedUse: "Gaming casual",
    mainFeature: "Sensor 12400 DPI programable",
    bestFor: "Gamers con presupuesto ajustado",
  },
  {
    id: "7",
    slug: "mouse-inalambrico-logitech-mock",
    name: "Mouse Inalámbrico Logitech M650",
    brand: "Logitech",
    category: "accesorios",
    price: 159000,
    stock: 28,
    rating: 4.6,
    badges: ["Recomendado", "Disponible"],
    description:
      "Mouse silencioso y cómodo para jornadas largas de trabajo. Buena opción si valoras orden en el escritorio y ergonomía.",
    shortTip: "Pensado para sesiones largas de trabajo.",
    specs: {
      Conexión: "Bluetooth y receptor USB",
      Batería: "Hasta 24 meses",
      Clics: "Silenciosos",
      Scroll: "Precisión SmartWheel",
      Compatibilidad: "Windows, macOS, ChromeOS",
    },
    useCases: ["Oficina", "Trabajo remoto", "Estudio", "Uso diario"],
    pros: ["Silencioso", "Batería duradera", "Cómodo para uso prolongado"],
    considerations: ["No es para gaming competitivo"],
    advisorReason:
      "Excelente para escritorio de trabajo. Si compartes espacio o usas el mouse muchas horas, es una compra que se siente desde el primer día.",
    image: "/products/mouse-logitech.jpg",
    colorAccent: "#2F80FF",
    recommendedUse: "Trabajo y productividad",
    mainFeature: "Clics silenciosos y batería larga",
    bestFor: "Profesionales que trabajan horas frente al PC",
  },
  {
    id: "8",
    slug: "diadema-gamer-logitech-mock",
    name: "Diadema Gamer Logitech G435",
    brand: "Logitech",
    category: "gaming",
    price: 349000,
    stock: 15,
    rating: 4.4,
    badges: ["Disponible"],
    description:
      "Audífonos ligeros e inalámbricos para gaming, clases y llamadas. Buen equilibrio entre comodidad y libertad de movimiento.",
    shortTip: "Ideal si buscas mejorar tu escritorio sin gastar de más.",
    specs: {
      Conexión: "Bluetooth y LIGHTSPEED 2.4GHz",
      Batería: "Hasta 18 horas",
      Micrófono: "Integrado con cancelación básica",
      Peso: "165 g",
      Compatibilidad: "PC, consolas, móvil",
    },
    useCases: ["Gaming", "Clases online", "Discord", "Música"],
    pros: ["Liviano", "Dual conexión", "Cómodo para horas de uso"],
    considerations: ["Aislamiento pasivo limitado", "No es la opción más premium en sonido"],
    advisorReason:
      "Tiene sentido si quieres libertad inalámbrica sin pagar por una diadema de gama alta. Para streaming profesional, evaluaría modelos con mejor micrófono.",
    image: "/products/headset-logitech.jpg",
    colorAccent: "#8B5CF6",
    recommendedUse: "Gaming y comunicación",
    mainFeature: "Inalámbrico dual con buena autonomía",
    bestFor: "Gamers y estudiantes que valoran comodidad",
  },
  {
    id: "9",
    slug: "teclado-mecanico-gamer-mock",
    name: "Teclado Mecánico Gamer Keychron K2",
    brand: "Keychron",
    category: "gaming",
    price: 429000,
    stock: 9,
    rating: 4.7,
    badges: ["Recomendado", "Disponible"],
    description:
      "Teclado mecánico compacto con buena respuesta táctil. Funciona bien para escribir, programar y jugar con sensación premium.",
    shortTip: "Rendimiento equilibrado para gaming casual.",
    specs: {
      Switches: "Gateron Brown",
      Layout: "75% compacto",
      Conexión: "Bluetooth y cable USB-C",
      Retroiluminación: "RGB",
      Batería: "Hasta 72 horas",
    },
    useCases: ["Gaming", "Programación", "Escritura intensa", "Setup minimalista"],
    pros: ["Buena sensación mecánica", "Compacto", "Dual modo"],
    considerations: ["Adaptación al layout 75%", "Más ruidoso que membrana"],
    advisorReason:
      "Recomendado si escribes o juegas mucho y quieres un teclado que dure años. Si solo usas el PC ocasionalmente, puede ser más de lo que necesitas.",
    image: "/products/keyboard-mechanical.jpg",
    colorAccent: "#00E5FF",
    recommendedUse: "Gaming y productividad",
    mainFeature: "Switches mecánicos Brown dual mode",
    bestFor: "Usuarios exigentes con escritorio compacto",
  },
  {
    id: "10",
    slug: "fuente-poder-550w-mock",
    name: "Fuente de Poder EVGA 550W 80 Plus",
    brand: "EVGA",
    category: "componentes",
    price: 319000,
    stock: 12,
    rating: 4.5,
    badges: ["Disponible"],
    description:
      "Fuente confiable para armar o actualizar un PC de gama media. Suficiente para configuraciones equilibradas sin sobredimensionar.",
    shortTip: "Conveniente si priorizas compatibilidad y precio.",
    specs: {
      Potencia: "550W",
      Certificación: "80 Plus Bronze",
      Conectores: "PCIe 6+2, SATA, CPU 8-pin",
      Ventilador: "120mm silencioso",
      Protecciones: "OVP, UVP, OCP, SCP",
    },
    useCases: ["Armado de PC", "Actualización de fuente", "Oficina y gaming medio"],
    pros: ["Marca confiable", "Potencia suficiente para RTX media", "Buena relación precio-calidad"],
    considerations: ["No apta para GPUs de gama muy alta", "Bronze, no Gold"],
    advisorReason:
      "Buena elección para builds moderados. Si planeas una RTX 4070 o superior, conviene subir de wattage.",
    image: "/products/psu-550w.jpg",
    colorAccent: "#FFD166",
    recommendedUse: "Armado y actualización de PC",
    mainFeature: "550W certificada 80 Plus",
    bestFor: "PCs de gama media con consumo controlado",
  },
  {
    id: "11",
    slug: "impresora-termica-80mm-mock",
    name: "Impresora Térmica 80mm POS",
    brand: "Epson",
    category: "impresoras",
    price: 589000,
    stock: 7,
    rating: 4.2,
    badges: ["Disponible"],
    description:
      "Impresora térmica para comercios, restaurantes y puntos de venta que necesitan tickets rápidos y confiables.",
    shortTip: "Una alternativa práctica para uso diario.",
    specs: {
      Ancho: "80mm",
      Velocidad: "200mm/s",
      Conexión: "USB, Ethernet, Bluetooth",
      Corte: "Automático parcial",
      Compatibilidad: "Windows, Android POS",
    },
    useCases: ["Restaurantes", "Retail", "Facturación rápida", "Puntos de venta"],
    pros: ["Rápida", "Múltiples conexiones", "Bajo mantenimiento térmico"],
    considerations: ["Solo papel térmico", "No imprime a color"],
    advisorReason:
      "Cumple bien en entornos comerciales con alto volumen de tickets. Verifica compatibilidad con tu software POS antes de comprar.",
    image: "/products/printer-thermal.jpg",
    colorAccent: "#94A3B8",
    recommendedUse: "Comercio y POS",
    mainFeature: "Impresión térmica 80mm rápida",
    bestFor: "Negocios con facturación frecuente",
  },
  {
    id: "12",
    slug: "tarjeta-grafica-rtx-4060-mock",
    name: "Tarjeta Gráfica NVIDIA RTX 4060 8GB",
    brand: "MSI",
    category: "componentes",
    price: 1899000,
    oldPrice: 2099000,
    stock: 5,
    rating: 4.8,
    badges: ["Recomendado", "Disponible"],
    description:
      "GPU actual para gaming en 1080p y 1440p moderado, además de aceleración en tareas creativas. Salto notable frente a generaciones anteriores.",
    shortTip: "Ideal si buscas mejorar tu escritorio sin gastar de más.",
    specs: {
      GPU: "NVIDIA RTX 4060",
      VRAM: "8GB GDDR6",
      Interfaz: "PCIe 4.0 x16",
      Salidas: "HDMI 2.1, DisplayPort 1.4a",
      TDP: "115W",
      Tecnologías: "DLSS 3, Ray Tracing",
    },
    useCases: ["Gaming 1080p/1440p", "Edición de video", "Render 3D ligero", "Streaming"],
    pros: ["DLSS 3", "Eficiencia energética", "Buen salto vs GTX previas"],
    considerations: ["Stock limitado", "Para 4K gaming conviene gama superior"],
    advisorReason:
      "Excelente actualización si vienes de una GTX 1660 o similar. Evalúa que tu fuente y gabinete sean compatibles.",
    image: "/products/gpu-rtx.jpg",
    colorAccent: "#38F8A5",
    recommendedUse: "Gaming y creación",
    mainFeature: "RTX 4060 con DLSS 3",
    bestFor: "Usuarios que quieren modernizar su PC",
  },
  {
    id: "13",
    slug: "base-refrigerante-portatil-mock",
    name: "Base Refrigerante para Portátil Cooler Master",
    brand: "Cooler Master",
    category: "accesorios",
    price: 119000,
    stock: 20,
    rating: 4.1,
    badges: ["Disponible"],
    description:
      "Base con ventiladores para reducir temperatura en portátiles que se calientan con uso prolongado. Mejora confort sin ser una solución mágica.",
    shortTip: "Ideal si priorizas compatibilidad y precio.",
    specs: {
      Ventiladores: "2 x 140mm",
      Altura: "Ajustable 5 niveles",
      Conexión: "USB",
      Compatibilidad: 'Hasta 17" portátiles',
      Iluminación: "LED azul opcional",
    },
    useCases: ["Gaming en portátil", "Edición", "Climas cálidos", "Uso prolongado en escritorio"],
    pros: ["Precio accesible", "Mejora flujo de aire", "Ergonómica"],
    considerations: ["No reemplaza limpieza interna", "Algo de ruido a máxima velocidad"],
    advisorReason:
      "Útil como complemento si tu portátil se calienta. Si el problema es grave, revisa también mantenimiento interno.",
    image: "/products/laptop-cooler.jpg",
    colorAccent: "#2F80FF",
    recommendedUse: "Complemento para portátiles",
    mainFeature: "Doble ventilador con altura ajustable",
    bestFor: "Portátiles que trabajan bajo carga",
  },
  {
    id: "14",
    slug: "ups-oficina-1000va-mock",
    name: "UPS APC 1000VA para Oficina",
    brand: "APC",
    category: "accesorios",
    price: 689000,
    stock: 10,
    rating: 4.6,
    badges: ["Recomendado", "Disponible"],
    description:
      "Respaldo de energía para proteger equipos y ganar minutos críticos ante cortes. Especialmente útil en oficinas y negocios.",
    shortTip: "Pensado para sesiones largas de trabajo.",
    specs: {
      Capacidad: "1000VA / 600W",
      Tomas: "6 protegidas + 2 con respaldo",
      Autonomía: "10-20 min según carga",
      Protección: "Sobretensión y picos",
      Software: "Monitoreo USB",
    },
    useCases: ["Oficina", "POS", "Router y modem", "Equipos de escritorio"],
    pros: ["Protección integral", "Marca confiable", "Tiempo para guardar trabajo"],
    considerations: ["No es para horas de respaldo", "Batería se degrada con los años"],
    advisorReason:
      "Recomendado si pierdes trabajo por cortes frecuentes o tienes equipos sensibles. Calcula cuántos dispositivos conectarás.",
    image: "/products/ups-apc.jpg",
    colorAccent: "#FFD166",
    recommendedUse: "Protección de equipos",
    mainFeature: "1000VA con protección de picos",
    bestFor: "Oficinas y negocios con cortes eléctricos",
  },
  {
    id: "15",
    slug: "consola-nintendo-switch-mock",
    name: "Consola Nintendo Switch OLED",
    brand: "Nintendo",
    category: "consolas",
    price: 1699000,
    stock: 4,
    rating: 4.9,
    badges: ["Recomendado", "Disponible"],
    description:
      "Consola híbrida con pantalla OLED vibrante. Ideal para jugar en casa o llevar, con catálogo familiar y títulos exclusivos.",
    shortTip: "Buena opción para setups de estudio y entretenimiento.",
    specs: {
      Pantalla: '7" OLED 720p portátil',
      Almacenamiento: "64GB expandible",
      Modos: "Portátil, sobremesa, TV",
      Batería: "4.5 a 9 horas",
      Incluye: "Base y Joy-Con",
    },
    useCases: ["Gaming familiar", "Viajes", "Juego local multijugador", "Regalo tecnológico"],
    pros: ["Pantalla OLED mejorada", "Versatilidad híbrida", "Catálogo exclusivo"],
    considerations: ["No compite en potencia con PS5/Xbox", "Stock variable"],
    advisorReason:
      "Excelente si valoras portabilidad y exclusivos de Nintendo. Si buscas 4K y AAA exigentes, mira otras consolas.",
    image: "/products/console-switch.jpg",
    colorAccent: "#F87171",
    recommendedUse: "Entretenimiento y regalo",
    mainFeature: "Pantalla OLED híbrida",
    bestFor: "Familias y jugadores casuales/portátiles",
  },
  {
    id: "16",
    slug: "kit-setup-oficina-inteligente-mock",
    name: "Kit Setup Oficina Inteligente",
    brand: "Gadget",
    category: "accesorios",
    price: 899000,
    oldPrice: 999000,
    stock: 8,
    rating: 4.5,
    badges: ["Mejor calidad/precio", "Disponible"],
    description:
      "Pack curado con webcam HD, mouse inalámbrico, base para portátil y hub USB. Pensado para montar un escritorio funcional sin adivinar compatibilidades.",
    shortTip: "Ideal si buscas mejorar tu escritorio sin gastar de más.",
    specs: {
      Incluye: "Webcam HD, Mouse BT, Hub USB-C, Soporte portátil",
      Compatibilidad: "Windows y macOS",
      "Ideal para": "Home office y estudio",
      Garantía: "1 año en accesorios",
    },
    useCases: ["Home office nuevo", "Regalo corporativo", "Estudiantes remotos", "Renovación de escritorio"],
    pros: ["Ahorro vs comprar por separado", "Selección coherente", "Fácil de implementar"],
    considerations: ["No incluye monitor ni portátil", "Componentes de gama media"],
    advisorReason:
      "Tiene sentido si empiezas desde cero o quieres ordenar tu espacio sin investigar cada accesorio por separado.",
    image: "/products/office-kit.jpg",
    colorAccent: "#00E5FF",
    recommendedUse: "Oficina en casa",
    mainFeature: "Pack coherente listo para trabajar",
    bestFor: "Quien monta o renueva su espacio de trabajo",
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

export function getProductsByCategory(category: string): Product[] {
  return products.filter((p) => p.category === category);
}

export function getFeaturedProducts(): Product[] {
  return products.filter((p) => p.badges.includes("Recomendado") || p.badges.includes("Mejor calidad/precio")).slice(0, 6);
}

/** Más vendidos: orden por rating y disponibilidad, para destacar en la landing. */
export function getBestSellers(limit = 4): Product[] {
  return [...products]
    .sort((a, b) => b.rating - a.rating || b.stock - a.stock)
    .slice(0, limit);
}

export function getRecommendedProducts(): Product[] {
  return products.filter((p) => p.rating >= 4.5).slice(0, 4);
}

export function getRelatedProducts(productId: string): Product[] {
  const product = products.find((p) => p.id === productId);
  if (!product) return [];
  return products.filter((p) => p.id !== productId && p.category === product.category).slice(0, 4);
}

export function searchProducts(query: string): Product[] {
  const q = query.toLowerCase();
  return products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.recommendedUse.toLowerCase().includes(q)
  );
}
