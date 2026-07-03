"use client";

import React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href?: string;
}

/** CTA principal con shimmer — inspirado en Magic UI, implementado manualmente */
export function ShimmerButton({ children, className, href, ...props }: ShimmerButtonProps) {
  const classes = cn(
    "btn-shimmer relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-lg px-6 text-sm font-semibold text-[#0a0a0b] shadow-lg shadow-electric/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/50",
    className
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
