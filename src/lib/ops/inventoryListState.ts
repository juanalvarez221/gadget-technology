/**
 * Inventario ops: el recorte (categoría, búsqueda, stock, foto, orden, página)
 * sobrevive editar un SKU y volver. URL para el historial; cookie para el
 * primer paint del servidor cuando el enlace no trae query.
 */

export const INVENTORY_LIST_PATH = "/dashboard/inventory";
export const INVENTORY_LIST_COOKIE = "ops-inventory-list";
export const INVENTORY_SCROLL_KEY = "gadget-ops-inventory-scroll";

export type InventoryStockFilter = "all" | "low" | "zero";
export type InventoryPhotoFilter = "all" | "missing";
/** name = A–Z; recent = últimos modificados primero (para retomar el trabajo). */
export type InventorySort = "name" | "recent";

export interface InventoryListState {
  category: string;
  query: string;
  stock: InventoryStockFilter;
  photo: InventoryPhotoFilter;
  sort: InventorySort;
  page: number;
}

export const DEFAULT_INVENTORY_LIST_STATE: InventoryListState = {
  category: "all",
  query: "",
  stock: "all",
  photo: "all",
  sort: "name",
  page: 1,
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STOCKS = new Set<InventoryStockFilter>(["all", "low", "zero"]);
const PHOTOS = new Set<InventoryPhotoFilter>(["all", "missing"]);
const SORTS = new Set<InventorySort>(["name", "recent"]);

function first(
  value: string | string[] | undefined | null
): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return (value ?? "").trim();
}

function parseStock(raw: string): InventoryStockFilter {
  return STOCKS.has(raw as InventoryStockFilter)
    ? (raw as InventoryStockFilter)
    : "all";
}

function parsePhoto(raw: string): InventoryPhotoFilter {
  return PHOTOS.has(raw as InventoryPhotoFilter)
    ? (raw as InventoryPhotoFilter)
    : "all";
}

function parseSort(raw: string): InventorySort {
  return SORTS.has(raw as InventorySort) ? (raw as InventorySort) : "name";
}

function parsePage(raw: string): number {
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

function parseCategory(raw: string): string {
  if (!raw || raw === "all") return "all";
  return SLUG_RE.test(raw) ? raw : "all";
}

export function parseInventoryListState(
  input:
    | URLSearchParams
    | Record<string, string | string[] | undefined>
    | string
): InventoryListState {
  const params =
    typeof input === "string"
      ? new URLSearchParams(input.startsWith("?") ? input.slice(1) : input)
      : input instanceof URLSearchParams
        ? input
        : new URLSearchParams(
            Object.entries(input).flatMap(([key, value]) => {
              const v = first(value);
              return v ? [[key, v]] : [];
            })
          );

  return {
    category: parseCategory(first(params.get("cat") ?? undefined)),
    query: first(params.get("q") ?? undefined).slice(0, 120),
    stock: parseStock(first(params.get("stock") ?? undefined)),
    photo: parsePhoto(first(params.get("photo") ?? undefined)),
    sort: parseSort(first(params.get("sort") ?? undefined)),
    page: parsePage(first(params.get("page") ?? undefined)),
  };
}

export function isDefaultInventoryListState(
  state: InventoryListState
): boolean {
  return (
    state.category === "all" &&
    state.query === "" &&
    state.stock === "all" &&
    state.photo === "all" &&
    state.sort === "name" &&
    state.page === 1
  );
}

export function inventoryListSearch(state: InventoryListState): string {
  const params = new URLSearchParams();
  if (state.category !== "all") params.set("cat", state.category);
  if (state.query) params.set("q", state.query);
  if (state.stock !== "all") params.set("stock", state.stock);
  if (state.photo !== "all") params.set("photo", state.photo);
  if (state.sort !== "name") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function inventoryListHref(state: InventoryListState): string {
  return `${INVENTORY_LIST_PATH}${inventoryListSearch(state)}`;
}

export function parseInventoryListCookie(value: string | undefined): InventoryListState {
  if (!value) return DEFAULT_INVENTORY_LIST_STATE;
  try {
    return parseInventoryListState(decodeURIComponent(value));
  } catch {
    return DEFAULT_INVENTORY_LIST_STATE;
  }
}

export function resolveInventoryListState(
  urlState: InventoryListState,
  cookieState: InventoryListState
): InventoryListState {
  if (!isDefaultInventoryListState(urlState)) return urlState;
  return cookieState;
}

function writeCookie(value: string, maxAge: number) {
  if (typeof document === "undefined") return;
  document.cookie = `${INVENTORY_LIST_COOKIE}=${value}; path=/; max-age=${maxAge}; samesite=lax`;
}

export function persistInventoryListState(state: InventoryListState) {
  if (typeof window === "undefined") return;
  const qs = inventoryListSearch(state).replace(/^\?/, "");
  if (!qs) {
    writeCookie("", 0);
  } else {
    writeCookie(encodeURIComponent(qs), 60 * 60 * 12);
  }
  const href = inventoryListHref(state);
  const current = `${window.location.pathname}${window.location.search}`;
  if (
    window.location.pathname === INVENTORY_LIST_PATH &&
    current !== href
  ) {
    window.history.replaceState(window.history.state, "", href);
  }
}

export function readInventoryListStateFromDocument(): InventoryListState {
  if (typeof document === "undefined") return DEFAULT_INVENTORY_LIST_STATE;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${INVENTORY_LIST_COOKIE}=`));
  if (!match) return DEFAULT_INVENTORY_LIST_STATE;
  return parseInventoryListCookie(match.slice(INVENTORY_LIST_COOKIE.length + 1));
}

export function persistInventoryScroll() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      INVENTORY_SCROLL_KEY,
      String(Math.round(window.scrollY))
    );
  } catch {
    // private mode
  }
}

export function consumeInventoryScroll(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(INVENTORY_SCROLL_KEY);
    sessionStorage.removeItem(INVENTORY_SCROLL_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}
