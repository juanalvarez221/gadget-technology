"use client";

import { useRef } from "react";
import type { ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { AGENT_NAME, AGENT_ROLE } from "@/lib/constants";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface InspectorChatShellProps {
  children: ReactNode;
  footer?: ReactNode;
  headerActions?: ReactNode;
  status?: "online" | "typing" | "away";
  statusLabel?: string;
  className?: string;
  bodyClassName?: string;
  titleId?: string;
  descriptionId?: string;
  bodyRef?: React.RefObject<HTMLDivElement | null>;
  /** Anuncia mensajes nuevos a lectores de pantalla con este nombre. */
  liveRegionLabel?: string;
  /** Activa glow y motion de presencia (widget flotante). */
  vivid?: boolean;
  /**
   * `fullscreen` = sesión edge-to-edge (móvil).
   * `card` = panel con radio (desktop / embebido).
   */
  sessionLayout?: "card" | "fullscreen";
}

const STATUS_DOT: Record<NonNullable<InspectorChatShellProps["status"]>, string> = {
  online: "bg-gt-success",
  typing: "bg-gt-yellow",
  away: "bg-muted",
};

export function InspectorChatShell({
  children,
  footer,
  headerActions,
  status = "online",
  statusLabel,
  className,
  bodyClassName,
  titleId,
  descriptionId,
  bodyRef,
  liveRegionLabel,
  vivid = false,
  sessionLayout = "card",
}: InspectorChatShellProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const fullscreen = sessionLayout === "fullscreen";
  const label =
    statusLabel ??
    (status === "typing" ? "escribiendo…" : status === "online" ? "en línea" : "ausente");

  useGSAP(
    () => {
      if (!vivid || !shellRef.current) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const glow = shellRef.current?.querySelector<HTMLElement>("[data-chat-aura]");
        const bar = shellRef.current?.querySelector<HTMLElement>("[data-chat-accent]");
        if (glow) {
          gsap.to(glow, {
            autoAlpha: 0.55,
            duration: 2.4,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        }
        if (bar) {
          gsap.fromTo(
            bar,
            { scaleX: 0, transformOrigin: "left center" },
            { scaleX: 1, duration: 0.55, ease: "power3.out", delay: 0.08 }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: shellRef, dependencies: [vivid] }
  );

  return (
    <div
      ref={shellRef}
      data-chat-session={sessionLayout}
      className={cn(
        "lab-card-glow lab-panel relative flex min-h-0 flex-col overflow-hidden",
        fullscreen ? "h-full rounded-none" : "rounded-2xl",
        vivid && "chat-shell--vivid",
        fullscreen && "chat-shell--fullscreen",
        className
      )}
    >
      {vivid && (
        <>
          <div
            data-chat-aura
            className={cn(
              "pointer-events-none absolute -inset-px z-0 opacity-40",
              fullscreen ? "rounded-none" : "rounded-2xl"
            )}
            style={{
              background:
                "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(245,196,0,0.28), transparent 60%)",
            }}
            aria-hidden
          />
          <div
            data-chat-accent
            className="pointer-events-none absolute inset-x-0 top-0 z-30 h-[2px] origin-left bg-gradient-to-r from-gt-yellow via-gt-yellow-hover to-transparent"
            aria-hidden
          />
        </>
      )}

      <header
        className={cn(
          "relative z-20 flex shrink-0 items-center gap-3 border-b px-3.5 py-3 sm:px-4",
          fullscreen && "pt-[max(0.75rem,env(safe-area-inset-top,0px))]",
          vivid
            ? "border-gt-yellow/15 bg-gradient-to-b from-[#1A1608]/95 to-[#121216]/92"
            : "border-border/70 bg-[#121216]/95 backdrop-blur-md"
        )}
      >
        <div className="relative shrink-0">
          <InspectorAvatar
            size="md"
            priority
            className={cn(
              "border border-gt-border-accent/60",
              vivid && "chat-avatar-ring shadow-[0_0_20px_rgba(245,196,0,0.25)]"
            )}
          />
          <span
            className={cn(
              "absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[#121216]",
              STATUS_DOT[status],
              (status === "typing" || (vivid && status === "online")) && "pulse-dot",
              vivid && status === "online" && "shadow-[0_0_8px_rgba(34,197,94,0.7)]"
            )}
            aria-hidden
          />
        </div>

        <div className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="truncate font-display text-[15px] font-bold tracking-tight text-foreground"
          >
            {AGENT_NAME}
          </h2>
          <p id={descriptionId} className="truncate text-xs text-gt-text-secondary sm:text-xs">
            <span
              className={cn(
                "capitalize",
                status === "typing" ? "text-gt-yellow" : "text-gt-success"
              )}
            >
              {label}
            </span>
            <span className="text-muted"> · {AGENT_ROLE}</span>
          </p>
        </div>

        {headerActions}
      </header>

      <div
        ref={bodyRef}
        className={cn(
          "chat-wallpaper relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3.5 sm:px-4 sm:py-4",
          vivid && "chat-wallpaper--vivid",
          bodyClassName
        )}
      >
        {vivid && (
          <div className="scanline-overlay pointer-events-none absolute inset-0 opacity-40" aria-hidden />
        )}
        <div
          className="relative z-10 space-y-2.5"
          {...(liveRegionLabel
            ? {
                role: "log",
                "aria-live": "polite" as const,
                "aria-relevant": "additions text" as const,
                "aria-label": liveRegionLabel,
              }
            : {})}
        >
          {children}
        </div>
      </div>

      {footer && (
        <div
          className={cn(
            "relative z-20 shrink-0 border-t px-3 py-2.5 sm:px-4 sm:py-3",
            fullscreen && "pb-[max(0.65rem,env(safe-area-inset-bottom,0px))]",
            vivid
              ? "border-gt-yellow/10 bg-gradient-to-t from-[#0A0A0C] to-[#121216]/95"
              : "border-border/60 bg-[#0C0C0E]/95 backdrop-blur-md"
          )}
        >
          {footer}
        </div>
      )}
    </div>
  );
}
