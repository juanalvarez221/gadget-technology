import { cn } from "@/lib/cn";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[var(--ops-radius-sm)] bg-[var(--ops-border)]",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
