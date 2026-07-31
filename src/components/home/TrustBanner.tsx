import {
  Truck,
  ShieldCheck,
  CreditCard,
  BadgeCheck,
  MessageCircle,
  Banknote,
} from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { icon: CreditCard, label: "Pago 100% seguro" },
  { icon: Banknote, label: "Contraentrega disponible" },
  { icon: Truck, label: "Envío a toda Colombia" },
  { icon: BadgeCheck, label: "Productos certificados" },
  { icon: MessageCircle, label: "Asesoría profesional incluida" },
  { icon: ShieldCheck, label: "Garantía oficial" },
] as const;

interface TrustBannerProps {
  embedded?: boolean;
}

export function TrustBanner({ embedded = false }: TrustBannerProps) {
  return (
    <div
      className={cn(
        "relative z-10 shrink-0 overflow-hidden",
        embedded
          ? "border-t border-gt-yellow/20 bg-gt-bg/75 py-3 backdrop-blur-md sm:py-3.5"
          : "border-y border-[rgba(245,196,0,0.08)] bg-gt-yellow-ultra py-4"
      )}
      data-fab-avoid={embedded ? "hero-trust" : undefined}
    >
      <div className="flex w-max animate-marquee-track [--duration:36s] hover:[animation-play-state:paused]">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
            {items.map((item) => (
              <span key={item.label} className="flex items-center">
                <span className="flex items-center gap-2 px-5 sm:px-6">
                  <item.icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0 text-gt-yellow",
                      embedded && "h-4 w-4"
                    )}
                  />
                  <span
                    className={cn(
                      "whitespace-nowrap text-xs sm:text-sm",
                      embedded
                        ? "font-semibold tracking-tight text-foreground"
                        : "text-gt-text-secondary"
                    )}
                  >
                    {item.label}
                  </span>
                </span>
                <span className="text-gt-yellow/80">·</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
