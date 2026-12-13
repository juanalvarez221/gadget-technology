import { readParam } from "@/lib/ops/listState";
import type { CouponStatus } from "@/lib/coupons/couponQuote";

export type CouponsFilter = "all" | CouponStatus | "free_shipping";

const FILTERS = new Set<CouponsFilter>([
  "all",
  "activo",
  "programado",
  "pausado",
  "vencido",
  "free_shipping",
]);

export function parseCouponsFilter(
  params: Record<string, string | string[] | undefined>
): CouponsFilter {
  const raw = readParam(params, "estado") as CouponsFilter;
  return FILTERS.has(raw) ? raw : "all";
}
