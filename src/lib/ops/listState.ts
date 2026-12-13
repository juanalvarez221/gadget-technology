/**
 * Helpers genéricos para estado de listas ops en la URL.
 * Inventario sigue usando inventoryListState.ts; Pedidos y futuras vistas
 * pueden apoyarse aquí para parse/serialize de query params.
 */

export type SortDirection = "asc" | "desc";

export interface OpsListSort {
  key: string;
  direction: SortDirection;
}

function first(value: string | string[] | undefined | null): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return (value ?? "").trim();
}

export function parsePositiveInt(
  raw: string | null | undefined,
  fallback = 1,
  max = 10_000
): number {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : fallback;
}

export function parseSortDirection(
  raw: string | null | undefined
): SortDirection {
  return raw === "desc" ? "desc" : "asc";
}

export function readParam(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
  key: string
): string {
  if (params instanceof URLSearchParams) {
    return first(params.get(key) ?? undefined);
  }
  return first(params[key]);
}

export function setParamIf(
  params: URLSearchParams,
  key: string,
  value: string,
  skipWhen: string | number = ""
) {
  if (value === "" || value === String(skipWhen)) return;
  params.set(key, value);
}

export function replaceListUrl(pathname: string, search: string) {
  if (typeof window === "undefined") return;
  const href = search ? `${pathname}?${search}` : pathname;
  const current = `${window.location.pathname}${window.location.search}`;
  if (window.location.pathname === pathname && current !== href) {
    window.history.replaceState(window.history.state, "", href);
  }
}
