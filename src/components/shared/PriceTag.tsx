import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";

interface PriceTagProps {
  price: number;
  oldPrice?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Resalta el precio en amarillo de marca + monospace (cards de producto) */
  accent?: boolean;
}

export function PriceTag({ price, oldPrice, size = "md", className, accent = false }: PriceTagProps) {
  const sizeClasses = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-2xl",
  };

  return (
    <div className={cn("flex flex-wrap items-baseline gap-2", className)}>
      <span
        className={cn(
          "font-bold",
          sizeClasses[size],
          accent ? "font-mono text-gt-yellow tracking-tight" : "text-foreground"
        )}
      >
        {formatMoney(price)}
      </span>
      {oldPrice && (
        <span className="text-sm text-muted line-through">{formatMoney(oldPrice)}</span>
      )}
    </div>
  );
}
