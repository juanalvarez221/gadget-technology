"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  Boxes,
  ContactRound,
  LayoutDashboard,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShoppingBag,
  ShoppingCart,
  TicketPercent,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { LogoutButton } from "@/components/dashboard/LogoutButton";
import { GadgetLogo } from "@/components/shared/GadgetLogo";
import { OpsSaveAckHost } from "@/components/dashboard/OpsSaveAck";
import { OpsBreadcrumbs } from "@/components/dashboard/ops/OpsBreadcrumbs";
import { OpsCommandPalette } from "@/components/dashboard/ops/OpsCommandPalette";
import {
  groupedNavFor,
  type AppRole,
  type DashboardNavItem,
} from "@/lib/auth/permissions";
import { layoutSpring } from "@/lib/motion/presets";
import { writeSidebarCollapsedCookie } from "@/lib/ops/sidebarCookie";
import {
  INVENTORY_LIST_PATH,
  inventoryListHref,
  readInventoryListStateFromDocument,
} from "@/lib/ops/inventoryListState";

const NAV_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/dashboard/inventory": Boxes,
  "/dashboard/orders": ShoppingCart,
  "/dashboard/coupons": TicketPercent,
  "/dashboard/carts": ShoppingBag,
  "/dashboard/customers": ContactRound,
  "/dashboard/metrics": BarChart3,
  "/dashboard/conversations": MessageSquare,
  "/dashboard/access": Users,
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export interface OpsShellProps {
  role: AppRole;
  roleLabel: string;
  userName: string;
  navItems: readonly DashboardNavItem[];
  sidebarCollapsedInitial: boolean;
  canCreateProduct?: boolean;
  canCreateCoupon?: boolean;
  canSearchOrders?: boolean;
  children: React.ReactNode;
}

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  items: readonly DashboardNavItem[];
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const groups = groupedNavFor(items);

  return (
    <nav aria-label="Secciones del panel" className="flex flex-1 flex-col px-2">
      {groups.map((group, groupIndex) => (
        <div
          key={group.id}
          role="group"
          aria-label={group.label}
          className={cn(groupIndex > 0 && (collapsed ? "mt-2" : "mt-3"))}
        >
          {collapsed ? (
            groupIndex > 0 ? (
              <div
                className="mx-auto mb-1.5 h-px w-6 bg-[var(--ops-border)]"
                aria-hidden
              />
            ) : null
          ) : (
            <p className="ops-nav-group px-3 pb-1.5 pt-0.5">{group.label}</p>
          )}
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const href =
                item.href === INVENTORY_LIST_PATH
                  ? inventoryListHref(readInventoryListStateFromDocument())
                  : item.href;
              const active = isActivePath(pathname, item.href);
              const Icon = NAV_ICONS[item.href] ?? LayoutDashboard;
              const link = (
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-[var(--ops-radius-sm)] border-l-2 px-3 py-1.5 text-[12px] font-semibold tracking-tight transition-colors duration-150",
                    active
                      ? "border-[var(--ops-accent)] bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                      : "border-transparent text-[var(--ops-text-secondary)] hover:bg-[var(--ops-row-hover)] hover:text-[var(--ops-text-primary)]",
                    collapsed && "justify-center border-l-0 px-0"
                  )}
                >
                  <Icon className="size-[18px] shrink-0" aria-hidden />
                  {!collapsed ? (
                    <span className="truncate">{item.label}</span>
                  ) : null}
                </Link>
              );

              if (!collapsed) {
                return <div key={item.href}>{link}</div>;
              }

              return (
                <Tooltip key={item.href} delayDuration={520}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right" tone="ops" className="max-w-[16.5rem]">
                    <p className="font-semibold tracking-tight">{item.label}</p>
                    <p className="mt-0.5 leading-relaxed opacity-85">{item.hint}</p>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function OpsShell({
  role,
  roleLabel,
  userName,
  navItems,
  sidebarCollapsedInitial,
  canCreateProduct = false,
  canCreateCoupon = false,
  canSearchOrders = false,
  children,
}: OpsShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(sidebarCollapsedInitial);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      writeSidebarCollapsedCookie(next);
      return next;
    });
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const chordB =
        (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "b";
      const bracket =
        e.key === "[" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target);

      if (!chordB && !bracket) return;
      e.preventDefault();
      toggleCollapsed();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleCollapsed]);

  const width = collapsed ? "var(--ops-sidebar-w-collapsed)" : "var(--ops-sidebar-w)";

  return (
    <TooltipProvider delayDuration={560} skipDelayDuration={0} disableHoverableContent>
      <div className="ops flex min-h-dvh bg-[var(--ops-bg)]">
        <a href="#ops-contenido" className="ops-skip">
          Saltar al contenido
        </a>

        <motion.aside
          aria-label="Navegación"
          initial={false}
          animate={{ width }}
          transition={layoutSpring}
          className="sticky top-0 z-40 hidden h-dvh shrink-0 flex-col border-r border-[var(--ops-border)] bg-[var(--ops-sidebar)] md:flex"
          style={{ width }}
        >
          <div
            className={cn(
              "relative flex h-[var(--ops-topbar-h)] items-center border-b border-[var(--ops-border)] px-3",
              collapsed ? "justify-center" : "justify-between gap-2"
            )}
          >
            <Link
              href="/dashboard"
              className={cn(
                "flex min-w-0 items-center",
                collapsed ? "justify-center" : "flex-1"
              )}
              title="Gadget Technology"
            >
              <GadgetLogo
                size="sm"
                className={cn(collapsed ? "h-7" : "h-8")}
                priority
              />
            </Link>
            {!collapsed ? (
              <Tooltip delayDuration={520}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Colapsar menú"
                    aria-keyshortcuts="Meta+B Control+B ["
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--ops-radius-sm)] text-[var(--ops-text-tertiary)] transition-colors hover:bg-[var(--ops-row-hover)] hover:text-[var(--ops-text-primary)]"
                  >
                    <PanelLeftClose className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" tone="ops" className="max-w-[14rem]">
                  <p className="font-semibold tracking-tight">Colapsar menú</p>
                  <p className="mt-0.5 leading-relaxed opacity-85">
                    Deja solo iconos. Atajo: [ o ⌘B.
                  </p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Tooltip delayDuration={520}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label="Expandir menú"
                    aria-keyshortcuts="Meta+B Control+B ["
                    className="absolute right-2 top-[14px] inline-flex size-8 items-center justify-center rounded-[var(--ops-radius-sm)] text-[var(--ops-text-tertiary)] transition-colors hover:bg-[var(--ops-row-hover)] hover:text-[var(--ops-text-primary)]"
                  >
                    <PanelLeftOpen className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right" tone="ops" className="max-w-[14rem]">
                  <p className="font-semibold tracking-tight">Expandir menú</p>
                  <p className="mt-0.5 leading-relaxed opacity-85">
                    Muestra el nombre de cada sección. Atajo: [ o ⌘B.
                  </p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="flex flex-1 flex-col overflow-y-auto py-3">
            <NavList items={navItems} pathname={pathname} collapsed={collapsed} />
          </div>

          <div
            className={cn(
              "border-t border-[var(--ops-border)] p-3",
              collapsed && "flex flex-col items-center gap-2"
            )}
          >
            {!collapsed ? (
              <div className="mb-2 min-w-0 px-1">
                <p className="truncate text-sm font-medium text-[var(--ops-text-primary)]">
                  {userName}
                </p>
                <p className="truncate text-xs text-[var(--ops-text-tertiary)]">
                  {roleLabel}
                </p>
              </div>
            ) : (
              <span className="sr-only">
                {userName}, {roleLabel}
              </span>
            )}
            <LogoutButton compact={collapsed} />
            <span className="sr-only" data-ops-role={role}>
              {role}
            </span>
          </div>
        </motion.aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-[var(--ops-topbar-h)] items-center gap-2 border-b border-[var(--ops-border)] bg-[color-mix(in_oklab,var(--ops-bg)_88%,transparent)] px-3 backdrop-blur-md sm:gap-3 sm:px-6">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Abrir menú"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </Button>

            <div className="min-w-0 flex-1">
              <OpsBreadcrumbs navItems={navItems} />
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-2 text-[var(--ops-text-secondary)]"
              onClick={() => {
                window.dispatchEvent(new Event("ops:open-command"));
              }}
              aria-label="Abrir paleta de comandos"
            >
              <Search className="size-3.5" />
              <span className="hidden text-xs sm:inline">Buscar</span>
              <kbd className="ops-mono hidden rounded border border-[var(--ops-border)] px-1.5 py-0.5 text-[10px] text-[var(--ops-text-tertiary)] sm:inline">
                ⌘K
              </kbd>
            </Button>

            <div className="hidden items-center gap-2 sm:flex md:hidden">
              <span className="max-w-[140px] truncate text-xs text-[var(--ops-text-secondary)]">
                {userName}
              </span>
              <LogoutButton />
            </div>
          </header>

          <main
            id="ops-contenido"
            tabIndex={-1}
            className="flex-1 px-4 py-5 outline-none sm:px-6 lg:px-8"
          >
            {children}
          </main>
        </div>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="ops flex !max-w-[min(100%,280px)] flex-col border-[var(--ops-border)] bg-[var(--ops-surface)] p-0"
          >
            <div className="flex h-[var(--ops-topbar-h)] shrink-0 items-center justify-between border-b border-[var(--ops-border)] px-4">
              <div className="flex items-center gap-2">
                <GadgetLogo size="sm" className="h-7" />
                <SheetTitle className="sr-only">Gadget Technology</SheetTitle>
                <SheetDescription className="sr-only">
                  Navegación del panel
                </SheetDescription>
              </div>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={() => setMobileOpen(false)}
                className="inline-flex size-8 items-center justify-center rounded-[var(--ops-radius-sm)] text-[var(--ops-text-tertiary)]"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto py-3">
              <NavList
                items={navItems}
                pathname={pathname}
                collapsed={false}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
            <div className="shrink-0 border-t border-[var(--ops-border)] p-4">
              <p className="truncate text-sm font-medium">{userName}</p>
              <p className="mb-3 text-xs text-[var(--ops-text-tertiary)]">
                {roleLabel}
              </p>
              <LogoutButton />
            </div>
          </SheetContent>
        </Sheet>

        <OpsCommandPalette
          navItems={navItems}
          canCreateProduct={canCreateProduct}
          canCreateCoupon={canCreateCoupon}
          canSearchOrders={canSearchOrders}
        />
        <OpsSaveAckHost />
      </div>
    </TooltipProvider>
  );
}
