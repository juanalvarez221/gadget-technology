"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import type { DashboardNavItem } from "@/lib/auth/permissions";

interface DashboardNavProps {
  items: readonly DashboardNavItem[];
}

/** Items are filtered server-side by permission; this only handles active state. */
export function DashboardNav({ items }: DashboardNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Secciones del panel" className="-mx-1 overflow-x-auto">
      <ul className="flex items-center gap-1 px-1">
        {items.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-gadget/12 text-gadget"
                    : "text-muted hover:bg-surface/60 hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
