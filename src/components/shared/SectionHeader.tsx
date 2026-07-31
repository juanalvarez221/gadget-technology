import { cn } from "@/lib/cn";

interface SectionHeaderProps {
  title: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
  badge?: string;
}

export function SectionHeader({
  title,
  description,
  align = "left",
  className,
  badge,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "mb-8 max-w-2xl md:mb-10",
        align === "center" && "mx-auto text-center",
        className
      )}
    >
      {badge && (
        <span className="type-kicker mb-3 inline-block rounded-md border border-gadget/25 bg-gadget/8 px-2.5 py-1 text-gadget">
          {badge}
        </span>
      )}
      <h2 className="type-h2 font-bold">{title}</h2>
      {description && (
        <p className="type-body mt-3 max-w-prose text-muted">{description}</p>
      )}
    </div>
  );
}
