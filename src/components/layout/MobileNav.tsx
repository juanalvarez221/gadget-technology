"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, ChevronDown, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCatalogHref } from "@/lib/catalogRoutes";
import { cn } from "@/lib/cn";
import { useState } from "react";
import { AGENT_CTA } from "@/lib/constants";
import { HeaderSearch } from "./HeaderSearch";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNav({ open, onClose }: MobileNavProps) {
  const pathname = usePathname();
  const categories = useCatalogCategories();
  const [catalogOpen, setCatalogOpen] = useState(true);

  if (!open) return null;

  const isCatalogActive = pathname === "/catalog" || pathname.startsWith("/catalog/");

  return (
    <div className="fixed inset-0 z-50 lg:hidden" data-fab-avoid="cover">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <nav className="absolute right-0 top-0 flex h-full w-[min(20rem,88vw)] flex-col border-l border-gt-border bg-gt-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-gt-border px-5 py-4">
          <span className="font-display font-bold">Menú</span>
          <Button
            variant="ghost"
            size="icon"
            className="cursor-pointer"
            onClick={onClose}
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="border-b border-gt-border px-4 py-4">
          <HeaderSearch />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={onClose}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-3 text-sm transition hover:bg-gt-surface-elevated",
                pathname === "/" && "bg-gt-surface-elevated font-medium text-foreground"
              )}
            >
              Inicio
            </Link>

            <button
              type="button"
              onClick={() => setCatalogOpen((v) => !v)}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-left text-sm transition hover:bg-gt-surface-elevated",
                isCatalogActive && "bg-gt-surface-elevated font-medium text-foreground"
              )}
            >
              Catálogo
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-gt-text-secondary transition-transform",
                  catalogOpen && "rotate-180"
                )}
              />
            </button>

            {catalogOpen && (
              <div className="mb-2 ml-2 flex flex-col gap-0.5 border-l border-gt-border pl-3">
                <Link
                  href="/catalog"
                  onClick={onClose}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition hover:bg-gt-surface-elevated",
                    pathname === "/catalog" && "text-gt-yellow"
                  )}
                >
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  Ver todo
                </Link>
                {categories.map((cat) => {
                  const Icon = getCategoryIcon(cat.icon);
                  const href = getCatalogHref(cat.slug);

                  return (
                    <Link
                      key={cat.id}
                      href={href}
                      onClick={onClose}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition hover:bg-gt-surface-elevated",
                        pathname === href && "text-gt-yellow"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1 font-medium">{cat.name}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            <Link
              href="/advisor"
              onClick={onClose}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-3 text-sm transition hover:bg-gt-surface-elevated",
                pathname === "/advisor" && "bg-gt-surface-elevated font-medium text-foreground"
              )}
            >
              {AGENT_CTA}
            </Link>
            <Link
              href="/contacto"
              onClick={onClose}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-3 text-sm transition hover:bg-gt-surface-elevated",
                pathname === "/contacto" && "bg-gt-surface-elevated font-medium text-foreground"
              )}
            >
              Contacto
            </Link>
          </div>
        </div>
      </nav>
    </div>
  );
}
