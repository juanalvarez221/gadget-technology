/**
 * Roles and permission matrix for the admin surface.
 *
 * Pure module: no environment access, no I/O. Safe to import from server
 * components, server actions, proxy and tests. Role names mirror the
 * `public.app_role` enum in db/migrations/20260729000001_extensions_and_enums.sql
 * so database RLS and application checks cannot drift.
 */

export const APP_ROLES = ["admin", "catalog_manager", "support", "viewer"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const PERMISSIONS = [
  "dashboard:view",
  "catalog:read",
  "catalog:write",
  "inventory:read",
  "inventory:write",
  "orders:read",
  "orders:write",
  "coupons:read",
  "coupons:write",
  "conversations:read",
  "conversations:write",
  "metrics:read",
  "ai:read",
  "access:read",
  "access:write",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ADMIN_PERMISSIONS: readonly Permission[] = PERMISSIONS;

const CATALOG_MANAGER_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "catalog:read",
  "catalog:write",
  "inventory:read",
  "inventory:write",
  "orders:read",
  "coupons:read",
  "coupons:write",
  "metrics:read",
  "ai:read",
];

const SUPPORT_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "catalog:read",
  "inventory:read",
  "orders:read",
  "orders:write",
  "coupons:read",
  "conversations:read",
  "conversations:write",
  "metrics:read",
];

const VIEWER_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "catalog:read",
  "inventory:read",
  "orders:read",
  "coupons:read",
  "conversations:read",
  "metrics:read",
];

export const ROLE_PERMISSIONS: Readonly<Record<AppRole, readonly Permission[]>> = {
  admin: ADMIN_PERMISSIONS,
  catalog_manager: CATALOG_MANAGER_PERMISSIONS,
  support: SUPPORT_PERMISSIONS,
  viewer: VIEWER_PERMISSIONS,
};

export const ROLE_LABELS: Readonly<Record<AppRole, string>> = {
  admin: "Administrador",
  catalog_manager: "Catálogo",
  support: "Soporte",
  viewer: "Solo lectura",
};

/** Most privileged first. used to pick a single label for a multi-role user. */
const ROLE_RANK: readonly AppRole[] = ["admin", "catalog_manager", "support", "viewer"];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

/** Keeps only recognized roles. Unknown strings from the database are dropped. */
export function parseRoles(values: readonly unknown[]): AppRole[] {
  const seen = new Set<AppRole>();
  for (const value of values) {
    if (isAppRole(value)) seen.add(value);
  }
  return ROLE_RANK.filter((role) => seen.has(role));
}

export function permissionsForRoles(roles: readonly AppRole[]): Permission[] {
  const granted = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) {
      granted.add(permission);
    }
  }
  return PERMISSIONS.filter((permission) => granted.has(permission));
}

export function can(roles: readonly AppRole[], permission: Permission): boolean {
  return roles.some((role) => (ROLE_PERMISSIONS[role] ?? []).includes(permission));
}

export function canEvery(
  roles: readonly AppRole[],
  permissions: readonly Permission[]
): boolean {
  return permissions.every((permission) => can(roles, permission));
}

export function canSome(
  roles: readonly AppRole[],
  permissions: readonly Permission[]
): boolean {
  return permissions.some((permission) => can(roles, permission));
}

export function highestRole(roles: readonly AppRole[]): AppRole | null {
  return ROLE_RANK.find((role) => roles.includes(role)) ?? null;
}

export function roleLabel(roles: readonly AppRole[]): string {
  const role = highestRole(roles);
  return role ? ROLE_LABELS[role] : "Sin acceso";
}

/**
 * Route → required permission. Longest prefix wins so nested segments inherit
 * their section's requirement without needing an entry each.
 */
const ROUTE_PERMISSIONS: ReadonlyArray<readonly [string, Permission]> = [
  ["/dashboard/access", "access:read"],
  ["/dashboard/catalog", "inventory:read"],
  ["/dashboard/customers", "orders:read"],
  ["/dashboard/carts", "orders:read"],
  ["/dashboard/inventory", "inventory:read"],
  ["/dashboard/orders", "orders:read"],
  ["/dashboard/coupons", "coupons:read"],
  ["/dashboard/conversations", "conversations:read"],
  ["/dashboard/metrics", "metrics:read"],
  ["/dashboard", "dashboard:view"],
];

export function requiredPermissionForPath(pathname: string): Permission | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  for (const [prefix, permission] of ROUTE_PERMISSIONS) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return permission;
    }
  }
  return null;
}

export type OpsNavGroup = "operar" | "seguimiento" | "sistema";

export const OPS_NAV_GROUPS: readonly { id: OpsNavGroup; label: string }[] = [
  { id: "operar", label: "Operar" },
  { id: "seguimiento", label: "Seguimiento" },
  { id: "sistema", label: "Sistema" },
];

export interface DashboardNavItem {
  href: string;
  label: string;
  permission: Permission;
  hint: string;
  group: OpsNavGroup;
}

export const DASHBOARD_NAV: readonly DashboardNavItem[] = [
  {
    href: "/dashboard",
    label: "Resumen",
    permission: "dashboard:view",
    hint: "Vista del día: stock, pedidos y lo que pide atención.",
    group: "operar",
  },
  {
    href: "/dashboard/inventory",
    label: "Inventario",
    permission: "inventory:read",
    hint: "Catálogo, stock, costos y qué se publica en vitrina.",
    group: "operar",
  },
  {
    href: "/dashboard/orders",
    label: "Pedidos",
    permission: "orders:read",
    hint: "Pedidos web, pago y preparación. Tocá un estado para filtrar.",
    group: "operar",
  },
  {
    href: "/dashboard/coupons",
    label: "Cupones",
    permission: "coupons:read",
    hint: "Descuentos en la compra y envío gratis. El cliente los escribe en el checkout.",
    group: "operar",
  },
  {
    href: "/dashboard/carts",
    label: "Carritos",
    permission: "orders:read",
    hint: "Checkouts a medias, para recuperar la venta.",
    group: "seguimiento",
  },
  {
    href: "/dashboard/customers",
    label: "Clientes",
    permission: "orders:read",
    hint: "Quién compró y los datos de contacto del pedido.",
    group: "seguimiento",
  },
  {
    href: "/dashboard/metrics",
    label: "Métricas",
    permission: "metrics:read",
    hint: "Vistas, tiempo en fichas, carritos y conversión (con consentimiento).",
    group: "sistema",
  },
  {
    href: "/dashboard/conversations",
    label: "Asesorías",
    permission: "conversations:read",
    hint: "Chats con el Inspector y qué se recomendó.",
    group: "seguimiento",
  },
  {
    href: "/dashboard/access",
    label: "Accesos",
    permission: "access:read",
    hint: "Quién entra al panel y con qué rol.",
    group: "sistema",
  },
];

export function visibleNavFor(roles: readonly AppRole[]): DashboardNavItem[] {
  return DASHBOARD_NAV.filter((item) => can(roles, item.permission));
}

export interface GroupedDashboardNav {
  id: OpsNavGroup;
  label: string;
  items: DashboardNavItem[];
}

export function groupedNavFor(
  items: readonly DashboardNavItem[]
): GroupedDashboardNav[] {
  return OPS_NAV_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    items: items.filter((item) => item.group === group.id),
  })).filter((group) => group.items.length > 0);
}
