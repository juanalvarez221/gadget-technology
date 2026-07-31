"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, LayoutGrid, ArrowUpRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCatalogHref } from "@/lib/catalogRoutes";
import { cn } from "@/lib/cn";
import { ScrollFadeUnderline } from "@/components/shared/ScrollFadeUnderline";

export function CatalogNavMenu() {
  const pathname = usePathname();
  const categories = useCatalogCategories();
  const [open, setOpen] = useState(false);
  const isCatalogActive = pathname === "/catalog" || pathname.startsWith("/catalog/");

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={cn(
            "group relative flex cursor-pointer items-center gap-1 rounded-lg px-3.5 py-2 text-sm transition-colors duration-200 outline-none",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gt-yellow",
            isCatalogActive
              ? "font-medium text-foreground"
              : "text-gt-text-secondary hover:text-foreground",
            open && "text-foreground"
          )}
          aria-label="Abrir menú de catálogo"
        >
          Catálogo
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-200",
              open && "rotate-180"
            )}
          />
          {isCatalogActive && (
            <ScrollFadeUnderline className="absolute inset-x-3 -bottom-[1.55rem] h-0.5 rounded-full bg-gt-yellow" />
          )}
        </button>
      </DropdownMenu.Trigger>

      <AnimatePresence>
        {open && (
          <DropdownMenu.Portal forceMount>
            <DropdownMenu.Content
              asChild
              align="start"
              sideOffset={12}
              onCloseAutoFocus={(e) => e.preventDefault()}
            >
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                className="z-50 w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-gt-border-accent bg-gt-surface/95 shadow-[0_24px_64px_rgba(0,0,0,0.55),0_0_0_1px_rgba(245,196,0,0.08)] backdrop-blur-xl"
              >
                <div className="border-b border-gt-border px-3 py-2.5">
                  <Link
                    href="/catalog"
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-[background-color,box-shadow] duration-200 hover:bg-gt-yellow-glow hover:shadow-[inset_0_0_0_1px_rgba(245,196,0,0.12)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gt-border-accent bg-gt-yellow-glow text-gt-yellow">
                        <LayoutGrid className="h-4 w-4" />
                      </span>
                      <p className="font-display text-sm font-bold tracking-tight text-foreground">
                        Ver todo el catálogo
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-gt-text-muted transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gt-yellow" />
                  </Link>
                </div>

                <div className="grid gap-1.5 p-2.5 sm:grid-cols-2">
                  {categories.map((cat) => {
                    const Icon = getCategoryIcon(cat.icon);
                    const href = getCatalogHref(cat.slug);
                    const active = pathname === href;

                    return (
                      <DropdownMenu.Item key={cat.id} asChild>
                        <Link
                          href={href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            "group flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 outline-none transition-[background-color,border-color,box-shadow,transform] duration-200",
                            "focus-visible:ring-2 focus-visible:ring-gt-yellow/40 active:scale-[0.99]",
                            active
                              ? "border-gt-border-accent bg-gt-yellow-glow shadow-[inset_0_0_0_1px_rgba(245,196,0,0.14)]"
                              : "border-transparent hover:border-gt-border-accent hover:bg-gt-surface-elevated hover:shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-gt-bg text-gt-yellow transition-[border-color,background-color,box-shadow] duration-200",
                              active
                                ? "border-gt-border-accent bg-gt-yellow-glow shadow-[0_0_16px_rgba(245,196,0,0.12)]"
                                : "border-gt-border group-hover:border-gt-border-accent group-hover:bg-gt-yellow-glow"
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <p
                            className={cn(
                              "min-w-0 flex-1 font-display text-sm font-semibold tracking-tight transition-colors duration-200",
                              active ? "text-gt-yellow" : "text-foreground group-hover:text-gt-yellow"
                            )}
                          >
                            {cat.name}
                          </p>
                          <ArrowUpRight
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 transition-all duration-200",
                              active
                                ? "translate-x-0 translate-y-0 text-gt-yellow opacity-100"
                                : "text-gt-text-muted opacity-0 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gt-yellow group-hover:opacity-100"
                            )}
                          />
                        </Link>
                      </DropdownMenu.Item>
                    );
                  })}
                </div>
              </motion.div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        )}
      </AnimatePresence>
    </DropdownMenu.Root>
  );
}
