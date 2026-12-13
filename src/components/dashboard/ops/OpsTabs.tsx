"use client";

import { useId, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { layoutSpring } from "@/lib/motion/presets";

export interface OpsTabItem {
  id: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface OpsTabsProps {
  items: readonly OpsTabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  children: (activeId: string) => React.ReactNode;
  className?: string;
  "aria-label"?: string;
}

export function OpsTabs({
  items,
  value,
  defaultValue,
  onValueChange,
  children,
  className,
  "aria-label": ariaLabel = "Secciones",
}: OpsTabsProps) {
  const listId = useId();
  const [internal, setInternal] = useState(
    defaultValue ?? items.find((i) => !i.disabled)?.id ?? items[0]?.id ?? ""
  );
  const active = value ?? internal;

  function select(id: string) {
    if (value === undefined) setInternal(id);
    onValueChange?.(id);
  }

  return (
    <div className={cn("space-y-4", className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        id={listId}
        className="relative flex flex-wrap gap-1 border-b border-[#1f1f23]"
      >
        {items.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={item.disabled}
              onClick={() => select(item.id)}
              className={cn(
                "relative -mb-px px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors duration-150 disabled:opacity-40",
                isActive
                  ? "text-[var(--ops-text-primary)]"
                  : "text-[var(--ops-text-secondary)] hover:text-[var(--ops-text-primary)]"
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="ops-mono ml-1.5 normal-case tracking-normal text-[var(--ops-text-tertiary)]">
                  {item.count}
                </span>
              ) : null}
              {isActive ? (
                <motion.span
                  layoutId={`${listId}-underline`}
                  className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-[var(--ops-accent)]"
                  transition={layoutSpring}
                />
              ) : null}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{children(active)}</div>
    </div>
  );
}
