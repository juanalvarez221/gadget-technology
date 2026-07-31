"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

interface CatalogPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function buildPageList(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function CatalogPagination({
  currentPage,
  totalPages,
  onPageChange,
}: CatalogPaginationProps) {
  if (totalPages <= 1) return null;

  const pages = buildPageList(currentPage, totalPages);

  return (
    <nav
      aria-label="Paginación del catálogo"
      className="mt-10 flex flex-col items-center gap-4 border-t border-gt-border pt-8"
    >
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className={cn(
            "inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm transition touch-manipulation",
            currentPage <= 1
              ? "cursor-not-allowed border-gt-border/60 text-gt-text-muted opacity-40"
              : "border-gt-border text-gt-text-secondary hover:border-gt-border-accent hover:text-gt-yellow"
          )}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pages.map((page, i) =>
          page === "ellipsis" ? (
            <span
              key={`e-${i}`}
              className="inline-flex h-11 min-w-8 items-center justify-center font-mono text-xs text-gt-text-muted"
              aria-hidden
            >
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={page === currentPage ? "page" : undefined}
              aria-label={`Página ${page}`}
              className={cn(
                "inline-flex h-11 min-w-11 items-center justify-center rounded-xl border font-mono text-sm transition touch-manipulation",
                page === currentPage
                  ? "border-gt-yellow bg-gt-yellow-glow font-bold text-gt-yellow"
                  : "border-gt-border text-gt-text-secondary hover:border-gt-border-accent hover:text-foreground"
              )}
            >
              {page}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className={cn(
            "inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm transition touch-manipulation",
            currentPage >= totalPages
              ? "cursor-not-allowed border-gt-border/60 text-gt-text-muted opacity-40"
              : "border-gt-border text-gt-text-secondary hover:border-gt-border-accent hover:text-gt-yellow"
          )}
          aria-label="Página siguiente"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
