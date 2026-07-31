"use client";

import { toast } from "sonner";
import { ShoppingBag } from "lucide-react";

export function notifyAddedToCart(productName?: string) {
  toast.success("Agregado al carrito", {
    description: productName
      ? productName
      : "Puedes seguir comprando o abrir el carrito cuando quieras.",
    icon: <ShoppingBag className="h-4 w-4 text-gt-yellow" aria-hidden />,
    duration: 3200,
  });
}

export function notifyKitAddedToCart(count: number) {
  toast.success("Kit agregado al carrito", {
    description:
      count === 1
        ? "1 componente listo para cerrar por WhatsApp."
        : `${count} componentes listos para cerrar por WhatsApp.`,
    icon: <ShoppingBag className="h-4 w-4 text-gt-yellow" aria-hidden />,
    duration: 3600,
  });
}
