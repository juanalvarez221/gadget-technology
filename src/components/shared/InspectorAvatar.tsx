import Image from "next/image";
import { cn } from "@/lib/cn";

interface InspectorAvatarProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  priority?: boolean;
  showRing?: boolean;
}

const sizes = { xs: 32, sm: 40, md: 48, lg: 56, xl: 72 } as const;

export function InspectorAvatar({
  size = "sm",
  className,
  priority = false,
  showRing = true,
}: InspectorAvatarProps) {
  const px = sizes[size];

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full bg-gt-surface-elevated",
        showRing && "border border-gt-border-accent ring-2 ring-gt-yellow/10",
        className
      )}
      style={{ width: px, height: px }}
    >
      <Image
        src="/inspector-avatar.png"
        alt="El Inspector — asesor tecnológico"
        width={1024}
        height={1024}
        priority={priority}
        sizes={`${px}px`}
        className="h-full w-full scale-[1.12] object-cover object-[center_12%]"
      />
    </div>
  );
}
