"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { SEARCH_PLACEHOLDER } from "@/lib/constants";
import { cn } from "@/lib/cn";

interface HeaderSearchProps {
  className?: string;
  variant?: "bar" | "icon";
}

export function HeaderSearch({ className, variant = "bar" }: HeaderSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (expanded) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [expanded]);

  function submitSearch(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    router.push(`/catalog?q=${encodeURIComponent(trimmed)}`);
    setExpanded(false);
    setQuery(trimmed);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    submitSearch(query);
  }

  if (variant === "icon") {
    return (
      <div className={cn("relative", className)}>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Cerrar búsqueda" : "Buscar productos"}
            aria-expanded={expanded}
            className={cn(
              "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-colors duration-200 touch-manipulation",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg",
              expanded
                ? "border-gt-border-accent bg-gt-surface-elevated text-foreground"
                : "border-transparent text-gt-text-secondary hover:border-gt-border hover:bg-gt-surface-elevated hover:text-foreground"
            )}
          >
            {expanded ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>

        {expanded && (
          <form
            onSubmit={handleSubmit}
            className="fixed inset-x-4 top-[calc(4.75rem+env(safe-area-inset-top,0px))] z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[min(18rem,calc(100vw-2rem))]"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gt-text-muted" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={SEARCH_PLACEHOLDER}
                aria-label="Buscar productos"
                className="h-11 w-full rounded-xl border border-gt-border-accent bg-gt-surface pl-10 pr-4 text-sm text-foreground shadow-[0_16px_48px_rgba(0,0,0,0.45)] outline-none placeholder:text-gt-text-muted focus-visible:border-gt-yellow/50"
              />
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={cn("relative w-full", className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gt-text-muted" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={SEARCH_PLACEHOLDER}
        aria-label="Buscar productos"
        title="Buscá por nombre, marca o uso"
        className="h-10 w-full rounded-full border border-gt-border bg-gt-surface/80 pl-10 pr-4 text-sm text-foreground outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-gt-text-muted hover:border-gt-border-accent focus-visible:border-gt-yellow/40 focus-visible:bg-gt-surface focus-visible:shadow-[0_0_0_3px_rgba(255,120,0,0.08)]"
      />
    </form>
  );
}
