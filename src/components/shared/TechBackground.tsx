import { cn } from "@/lib/cn";

interface TechBackgroundProps {
  className?: string;
}

export function TechBackground({ className }: TechBackgroundProps) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 overflow-hidden lab-bg",
        className
      )}
      aria-hidden
    >
      <div className="absolute inset-0 blueprint-grid opacity-[0.5]" />
      <div className="absolute inset-0 tech-grid-bg opacity-25" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#050506_70%)]" />
      <div className="absolute right-[8%] top-[6%] h-[min(420px,45vh)] w-[min(480px,50vw)] rounded-full bg-electric/[0.06] blur-[100px]" />
      <div className="absolute left-[6%] top-[18%] h-64 w-72 rounded-full bg-cyan/[0.035] blur-[80px]" />
      <div className="absolute left-0 right-0 top-[48%] h-px bg-gradient-to-r from-transparent via-cyan/[0.08] to-transparent" />
      <div className="absolute -right-32 top-1/3 h-56 w-56 rounded-full bg-violet/[0.035] blur-[90px]" />
    </div>
  );
}

export { TechBackground as LabBackground };
