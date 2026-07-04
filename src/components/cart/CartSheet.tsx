"use client";

import { MessageCircle } from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface CartSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CartSheet({ open, onClose }: CartSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        <h2 className="text-lg font-semibold">Tu selección</h2>
        <div className="mt-8 flex flex-col items-center text-center">
          <p className="text-lg font-semibold text-foreground">¿Ya sabés qué necesitás?</p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            Hablalo con Gadget y armamos el pedido por WhatsApp — sin checkout complicado.
          </p>
          <Button className="mt-8 w-full" asChild>
            <a
              href={buildWhatsAppUrl({ type: "cart" })}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
            >
              <MessageCircle className="h-4 w-4" />
              Hablar con Gadget
            </a>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
