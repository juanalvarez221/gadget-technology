import {
  Truck,
  ShieldCheck,
  Headset,
  CreditCard,
  BadgeCheck,
  MessageCircle,
} from "lucide-react";

const items = [
  { icon: Truck, label: "Envío a toda Colombia" },
  { icon: ShieldCheck, label: "Garantía oficial" },
  { icon: Headset, label: "Soporte técnico 24h" },
  { icon: CreditCard, label: "Pago seguro" },
  { icon: BadgeCheck, label: "Productos certificados" },
  { icon: MessageCircle, label: "Asesoría sin costo" },
];

export function TrustBanner() {
  return (
    <div className="relative z-10 overflow-hidden border-y border-[rgba(245,196,0,0.08)] bg-gt-yellow-ultra py-4">
      <div className="flex w-max animate-marquee-track [--duration:32s] hover:[animation-play-state:paused]">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
            {items.map((item) => (
              <span key={item.label} className="flex items-center">
                <span className="flex items-center gap-2 px-6">
                  <item.icon className="h-3.5 w-3.5 text-gt-yellow" />
                  <span className="text-[13px] text-gt-text-secondary">{item.label}</span>
                </span>
                <span className="text-gt-yellow">·</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
