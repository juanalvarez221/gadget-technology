"use client";

import { Toaster } from "sonner";

export function ToastProvider() {
  return (
    <Toaster
      position="top-center"
      theme="dark"
      closeButton
      visibleToasts={4}
      duration={8000}
      gap={10}
      offset={16}
      style={{ zIndex: 2147483646 }}
      className="ops-toaster"
      toastOptions={{
        classNames: {
          toast:
            "!border-[var(--ops-border,#3f3f46)] !bg-[var(--ops-surface,#18181b)] !text-[var(--ops-text-primary,#fafafa)] !shadow-[0_12px_40px_rgba(0,0,0,0.5)]",
          title: "!text-sm !font-semibold !tracking-tight",
          description: "!text-xs !text-[var(--ops-text-secondary,#a1a1aa)]",
          closeButton:
            "!border-[var(--ops-border,#3f3f46)] !bg-[var(--ops-surface-elevated,#27272a)] !text-[var(--ops-text-secondary,#a1a1aa)] hover:!border-[var(--ops-accent,#ff7800)]/40 hover:!text-[var(--ops-accent,#ff7800)]",
          success: "!border-[color-mix(in_oklab,var(--ops-accent,#ff7800)_45%,transparent)]",
          actionButton:
            "!bg-[var(--ops-accent,#ff7800)] !text-[#09090b] !font-semibold",
          cancelButton:
            "!bg-[var(--ops-surface-elevated,#27272a)] !text-[var(--ops-text-secondary,#a1a1aa)]",
          icon: "!text-[var(--ops-accent,#ff7800)]",
        },
      }}
    />
  );
}
