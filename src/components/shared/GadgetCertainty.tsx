import type { ProductCertainty } from "@/types/product";
import { cn } from "@/lib/cn";

const certaintyConfig: Record<
  ProductCertainty,
  { label: string; description: string; className: string }
> = {
  alto: {
    label: "Certeza alta",
    description: "Gadget lo recomienda con confianza para el perfil indicado.",
    className: "border-gt-success/30 bg-gt-success/10 text-gt-success",
  },
  medio: {
    label: "Certeza media",
    description: "Buena opción si tu uso coincide; conviene validar detalles antes de comprar.",
    className: "border-gt-yellow/30 bg-gt-yellow-glow text-gt-yellow",
  },
  condicionado: {
    label: "Certeza condicionada",
    description: "Puede servir, pero depende de compatibilidad o contexto técnico.",
    className: "border-gt-text-secondary/30 bg-gt-surface-elevated text-gt-text-secondary",
  },
};

interface GadgetCertaintyProps {
  certainty: ProductCertainty;
  profile: string;
  className?: string;
}

export function GadgetCertainty({ certainty, profile, className }: GadgetCertaintyProps) {
  const config = certaintyConfig[certainty];

  return (
    <div
      className={cn("rounded-lg border px-3 py-2.5", config.className, className)}
      role="status"
      aria-label={`${config.label}: ${profile}`}
    >
      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest">{config.label}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{profile}</p>
      <p className="mt-1 text-xs text-gt-text-secondary">{config.description}</p>
    </div>
  );
}
