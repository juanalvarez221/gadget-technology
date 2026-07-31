import type { Product } from "@/types/product";

/** Productos por página en catálogo y categorías */
export const CATALOG_PAGE_SIZE = 12;

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
}

export function paginateProducts<T>(
  items: T[],
  page: number,
  pageSize = CATALOG_PAGE_SIZE
): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  const end = start + pageSize;

  return {
    items: items.slice(start, end),
    total,
    totalPages,
    currentPage,
    pageSize,
    startIndex: total === 0 ? 0 : start + 1,
    endIndex: Math.min(end, total),
  };
}

export function parsePageParam(value: string | null | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.floor(n);
}

/** Helper tipado para el catálogo de productos */
export function paginateCatalog(items: Product[], page: number) {
  return paginateProducts(items, page);
}
