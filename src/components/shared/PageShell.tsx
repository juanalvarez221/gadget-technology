import { LabBackground } from "@/components/shared/TechBackground";
import { cn } from "@/lib/cn";

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  withBackground?: boolean;
}

export function PageShell({ children, className, withBackground = true }: PageShellProps) {
  return (
    <div className={cn("relative min-h-screen", className)}>
      {withBackground && <LabBackground />}
      <div className="relative">{children}</div>
    </div>
  );
}
