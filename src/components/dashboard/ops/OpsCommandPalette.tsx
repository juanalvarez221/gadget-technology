"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ContactRound,
  LayoutDashboard,
  MessageSquare,
  PackagePlus,
  Search,
  ShoppingBag,
  ShoppingCart,
  TicketPercent,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  groupedNavFor,
  type DashboardNavItem,
} from "@/lib/auth/permissions";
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

export interface OpsCommandPaletteProps {
  navItems: readonly DashboardNavItem[];
  canCreateProduct: boolean;
  canCreateCoupon: boolean;
  canSearchOrders: boolean;
}

export function OpsCommandPalette({
  navItems,
  canCreateProduct,
  canCreateCoupon,
  canSearchOrders,
}: OpsCommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const groups = groupedNavFor(navItems);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("ops:open-command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("ops:open-command", onOpen);
    };
  }, []);

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Paleta de comandos"
      description="Navegar y acciones rápidas del panel"
    >
      <Command>
        <CommandInput placeholder="Buscar sección o acción…" />
        <CommandList>
          <CommandEmpty>Sin resultados.</CommandEmpty>
          {groups.map((group) => (
            <CommandGroup key={group.id} heading={group.label}>
              {group.items.map((item) => {
                const Icon = NAV_ICONS[item.href] ?? LayoutDashboard;
                const href =
                  item.href === INVENTORY_LIST_PATH
                    ? inventoryListHref(readInventoryListStateFromDocument())
                    : item.href;
                return (
                  <CommandItem
                    key={item.href}
                    value={`nav ${group.label} ${item.label} ${item.hint}`}
                    onSelect={() => go(href)}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="flex min-w-0 flex-col">
                      <span>{item.label}</span>
                      <span className="truncate text-[11px] font-normal text-[var(--ops-text-tertiary)]">
                        {item.hint}
                      </span>
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          ))}
          {(canCreateProduct || canCreateCoupon || canSearchOrders) && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Acciones">
                {canCreateProduct ? (
                  <CommandItem
                    value="crear producto nuevo inventario"
                    onSelect={() => go("/dashboard/inventory/nuevo")}
                  >
                    <PackagePlus className="size-4 shrink-0" />
                    <span>Crear producto</span>
                  </CommandItem>
                ) : null}
                {canCreateCoupon ? (
                  <CommandItem
                    value="crear cupon nuevo descuento envio"
                    onSelect={() => go("/dashboard/coupons/nuevo")}
                  >
                    <TicketPercent className="size-4 shrink-0" />
                    <span>Crear cupón</span>
                  </CommandItem>
                ) : null}
                {canSearchOrders ? (
                  <CommandItem
                    value="buscar pedido orders"
                    onSelect={() => go("/dashboard/orders?q=")}
                  >
                    <Search className="size-4 shrink-0" />
                    <span>Buscar pedido</span>
                    <CommandShortcut>⌘K</CommandShortcut>
                  </CommandItem>
                ) : null}
              </CommandGroup>
            </>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
