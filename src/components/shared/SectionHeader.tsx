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
        <span className="mb-3 inline-block rounded-md border border-gadget/25 bg-gadget/8 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-widest text-gadget">
          {badge}
        </span>
      )}
      <h2 className="text-2xl font-bold tracking-tight md:text-3xl lg:text-[2rem]">{title}</h2>
      {description && (
        <p className="mt-3 text-base leading-relaxed text-muted md:text-[1.05rem]">{description}</p>
      )}
    </div>
  );
}
