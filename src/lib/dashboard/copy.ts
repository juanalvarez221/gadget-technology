/** Static UI copy for the admin surface. No operational data lives here. */

export const DASHBOARD_VALUE_PROPS = [
  {
    title: "Vender con más contexto",
    description:
      "Sabés qué productos consultan más y por qué motivo, no solo cuántos visitaron una página.",
  },
  {
    title: "No perder oportunidades",
    description:
      "Pedidos, conversaciones y solicitudes de asesoría visibles en un solo lugar.",
  },
  {
    title: "Controlar inventario a tiempo",
    description:
      "Alertas de stock bajo antes de que un cliente encuentre un producto agotado.",
  },
] as const;

/**
 * Shown whenever an operational table has no Supabase connection. The panel
 * never fabricates numbers, so the empty state has to explain why.
 */
export const NEEDS_SUPABASE_COPY = {
  title: "Sin conexión a la base operativa",
  description:
    "Este módulo lee datos reales de Supabase. Configurá la URL pública y la clave de servicio del servidor para verlos.",
} as const;
