"use client";

import { cn } from "@/lib/cn";

interface AnalysisRadarProps {
  className?: string;
  size?: number;
}

export function AnalysisRadar({ className, size = 200 }: AnalysisRadarProps) {
  const ring = "absolute rounded-full border border-gt-yellow/10";
  return (
    <div
      className={cn("pointer-events-none relative", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <div className={cn(ring, "inset-0")} />
      <div className={cn(ring, "inset-[15%]")} />
      <div className={cn(ring, "inset-[30%]")} />
      <div className={cn(ring, "inset-[45%]")} />
      <div
        className="radar-sweep absolute inset-0 origin-center rounded-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, rgba(245,196,0,0.12) 30deg, transparent 60deg)",
        }}
      />
      <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gt-yellow shadow-[0_0_12px_rgba(245,196,0,0.6)]" />
    </div>
  );
}
