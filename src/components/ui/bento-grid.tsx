import { cn } from "@/lib/cn";

export function BentoGrid({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("grid auto-rows-[minmax(120px,auto)] grid-cols-1 gap-4 md:grid-cols-3", className)}>
      {children}
    </div>
  );
}

export function BentoCard({
  className,
  title,
  description,
  icon,
  span = 1,
}: {
  className?: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  span?: 1 | 2 | 3;
}) {
  return (
    <div
      className={cn(
        "group glass-card relative overflow-hidden rounded-xl p-6 transition hover:border-electric/30",
        span === 2 && "md:col-span-2",
        span === 3 && "md:col-span-3",
        className
      )}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-electric/5 to-transparent opacity-0 transition group-hover:opacity-100" />
      <div className="relative">
        {icon && <div className="mb-3 text-cyan">{icon}</div>}
        <h3 className="mb-2 font-semibold">{title}</h3>
        <p className="text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}
