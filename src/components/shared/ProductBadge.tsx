import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

const badgeMap: Record<string, "default" | "success" | "warning" | "violet"> = {
  Disponible: "success",
  "Ideal para gaming": "violet",
  "Mejor calidad/precio": "warning",
  Recomendado: "default",
};

export function ProductBadge({ label, className }: { label: string; className?: string }) {
  const variant = badgeMap[label] ?? "secondary";
  return (
    <Badge variant={variant} className={cn(className)}>
      {label}
    </Badge>
  );
}
