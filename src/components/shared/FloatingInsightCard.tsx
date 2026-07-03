"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

interface FloatingInsightCardProps {
  title: string;
  value: string;
  icon?: React.ReactNode;
  className?: string;
  delay?: number;
}

export function FloatingInsightCard({
  title,
  value,
  icon,
  className,
  delay = 0,
}: FloatingInsightCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className={cn("glass-card rounded-lg p-3 shadow-lg", className)}
    >
      <div className="flex items-center gap-2">
        {icon && <div className="text-cyan">{icon}</div>}
        <div>
          <p className="text-xs text-muted">{title}</p>
          <p className="text-sm font-medium">{value}</p>
        </div>
      </div>
    </motion.div>
  );
}
