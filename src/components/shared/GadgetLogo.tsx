import Image from "next/image";
import { cn } from "@/lib/cn";

interface GadgetLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}

/** Alturas objetivo; en header se sobreescriben con utilidades Tailwind si hace falta */
const heights = { sm: 40, md: 52, lg: 64 } as const;

export function GadgetLogo({ className, size = "md", priority = false }: GadgetLogoProps) {
  const height = heights[size];

  return (
    <Image
      src="/gadget-logo.png"
      alt="Gadget Technology"
      width={1024}
      height={1024}
      priority={priority}
      loading={priority ? "eager" : undefined}
      sizes={`${height}px`}
      className={cn("w-auto shrink-0 object-contain", className)}
      style={className?.includes("h-") ? undefined : { height }}
    />
  );
}
