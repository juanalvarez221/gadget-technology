import Image from "next/image";
import { cn } from "@/lib/cn";

interface GadgetLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}

/** Alturas objetivo; ancho derivado del ratio 1:1 del asset oficial */
const heights = { sm: 40, md: 48, lg: 56 } as const;

export function GadgetLogo({ className, size = "md", priority = false }: GadgetLogoProps) {
  const height = heights[size];

  return (
    <Image
      src="/gadget-logo.png"
      alt="Gadget Technology"
      width={1024}
      height={1024}
      priority={priority}
      className={cn("w-auto shrink-0 object-contain", className)}
      style={{ height }}
    />
  );
}
