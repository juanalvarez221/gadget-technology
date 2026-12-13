export const OPS_SIDEBAR_COOKIE = "ops-sidebar-collapsed";
export const OPS_SIDEBAR_MAX_AGE = 60 * 60 * 24 * 365;

export function parseSidebarCollapsed(value: string | undefined): boolean {
  return value === "1";
}

export function writeSidebarCollapsedCookie(collapsed: boolean): void {
  if (typeof document === "undefined") return;
  const value = collapsed ? "1" : "0";
  document.cookie = `${OPS_SIDEBAR_COOKIE}=${value}; path=/; max-age=${OPS_SIDEBAR_MAX_AGE}; samesite=lax`;
}
