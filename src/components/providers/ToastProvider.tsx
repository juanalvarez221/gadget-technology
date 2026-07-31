"use client";

import { Toaster } from "sonner";

export function ToastProvider() {
  return (
    <Toaster
      position="bottom-right"
      theme="dark"
      closeButton
      gap={10}
      offset={{ bottom: "1.25rem", right: "1.25rem" }}
      toastOptions={{
        classNames: {
          toast:
            "lab-card !border-gt-border-accent !bg-gt-surface !text-foreground !shadow-[0_12px_40px_rgba(0,0,0,0.45)]",
          title: "!font-display !text-sm !font-bold !tracking-tight",
          description: "!text-xs !text-gt-text-secondary",
          closeButton:
            "!border-gt-border !bg-gt-surface-elevated !text-gt-text-secondary hover:!border-gt-yellow/40 hover:!text-gt-yellow",
          success: "!border-gt-border-accent",
          icon: "!text-gt-yellow",
        },
      }}
    />
  );
}
