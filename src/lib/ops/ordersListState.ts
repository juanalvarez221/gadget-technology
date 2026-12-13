/**
 * Pedidos ops: filtros en URL para no perder contexto al cerrar sheets.
 */

import {
  parsePositiveInt,
  readParam,
  replaceListUrl,
  setParamIf,
  type SortDirection,
} from "@/lib/ops/listState";

export const ORDERS_LIST_PATH = "/dashboard/orders";

export type OrdersPaymentFilter = "all" | "cod" | "wompi" | "manual";
export type OrdersProofFilter =
  | "all"
  | "pending_review"
  | "awaiting_upload"
  | "verified";
export type OrdersDateFilter = "all" | "today" | "7d" | "30d";

export interface OrdersListState {
  status: string;
  payment: OrdersPaymentFilter;
  proof: OrdersProofFilter;
  date: OrdersDateFilter;
  city: string;
  query: string;
  page: number;
  sort: string;
  dir: SortDirection;
}

export const DEFAULT_ORDERS_LIST_STATE: OrdersListState = {
  status: "",
  payment: "all",
  proof: "all",
  date: "all",
  city: "",
  query: "",
  page: 1,
  sort: "",
  dir: "asc",
};

const PAYMENTS = new Set<OrdersPaymentFilter>([
  "all",
  "cod",
  "wompi",
  "manual",
]);
const PROOFS = new Set<OrdersProofFilter>([
  "all",
  "pending_review",
  "awaiting_upload",
  "verified",
]);
const DATES = new Set<OrdersDateFilter>(["all", "today", "7d", "30d"]);

function first(value: string | string[] | undefined | null): string {
  if (Array.isArray(value)) return value[0]?.trim() ?? "";
  return (value ?? "").trim();
}

export function parseOrdersListState(
  input:
    | URLSearchParams
    | Record<string, string | string[] | undefined>
    | string
): OrdersListState {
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

  const paymentRaw = readParam(params, "payment") as OrdersPaymentFilter;
  const proofRaw = readParam(params, "proof") as OrdersProofFilter;
  const dateRaw = readParam(params, "date") as OrdersDateFilter;
  const dirRaw = readParam(params, "dir");

  return {
    status: readParam(params, "status").slice(0, 64),
    payment: PAYMENTS.has(paymentRaw) ? paymentRaw : "all",
    proof: PROOFS.has(proofRaw) ? proofRaw : "all",
    date: DATES.has(dateRaw) ? dateRaw : "all",
    city: readParam(params, "city").slice(0, 80),
    query: readParam(params, "q").slice(0, 120),
    page: parsePositiveInt(readParam(params, "page")),
    sort: readParam(params, "sort").slice(0, 40),
    dir: dirRaw === "desc" ? "desc" : "asc",
  };
}

export function ordersListSearch(state: OrdersListState): string {
  const params = new URLSearchParams();
  setParamIf(params, "status", state.status);
  setParamIf(params, "payment", state.payment, "all");
  setParamIf(params, "proof", state.proof, "all");
  setParamIf(params, "date", state.date, "all");
  setParamIf(params, "city", state.city);
  setParamIf(params, "q", state.query);
  if (state.page > 1) params.set("page", String(state.page));
  setParamIf(params, "sort", state.sort);
  if (state.sort && state.dir === "desc") params.set("dir", "desc");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function persistOrdersListState(state: OrdersListState) {
  if (typeof window === "undefined") return;
  replaceListUrl(ORDERS_LIST_PATH, ordersListSearch(state).replace(/^\?/, ""));
}
