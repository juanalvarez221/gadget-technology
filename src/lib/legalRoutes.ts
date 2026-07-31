export const LEGAL_ROUTES = {
  datos: "/legal/datos",
  pedidos: "/legal/pedidos",
  contraentrega: "/legal/pedidos#contraentrega",
  tarjeta: "/legal/pedidos#tarjeta",
} as const;

export type LegalTabId = "datos" | "pedidos";

export const LEGAL_TABS: { id: LegalTabId; label: string; href: string }[] = [
  { id: "datos", label: "Tratamiento de datos", href: LEGAL_ROUTES.datos },
  { id: "pedidos", label: "Pedidos", href: LEGAL_ROUTES.pedidos },
];

export const FOOTER_LEGAL_LINKS = [
  { href: LEGAL_ROUTES.datos, label: "Política de tratamiento de datos" },
  { href: LEGAL_ROUTES.pedidos, label: "Política de pedidos" },
] as const;
