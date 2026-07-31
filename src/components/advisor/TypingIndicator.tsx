"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface TypingIndicatorProps {
  className?: string;
}

export function TypingIndicator({ className }: TypingIndicatorProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { reduceMotion } = context.conditions!;
          const dots = gsap.utils.toArray<HTMLElement>("[data-typing-dot]", rootRef.current!);

          if (reduceMotion) {
            gsap.set(dots, { autoAlpha: 0.55, y: 0 });
            return;
          }

          const tl = gsap.timeline({ repeat: -1 });
          dots.forEach((dot, i) => {
            tl.to(
              dot,
              {
                y: -3.5,
                autoAlpha: 1,
                duration: 0.28,
                ease: "power2.out",
                yoyo: true,
                repeat: 1,
              },
              i * 0.12
            );
          });
          tl.to({}, { duration: 0.28 });
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <div
      ref={rootRef}
      data-chat-message
      data-message-id="typing"
      data-role="advisor"
      className={cn("flex w-full justify-start gap-2", className)}
      aria-live="polite"
      aria-label="El Inspector está escribiendo"
    >
      <InspectorAvatar size="xs" showRing={false} className="mt-1 border border-gt-border-accent/80" />
      <div className="chat-bubble chat-bubble--advisor relative rounded-2xl rounded-tl-sm bg-[#1A1A1F] px-3.5 py-3 shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
        <span
          className="chat-bubble-tail chat-bubble-tail--advisor absolute top-0 -left-1.5 h-3 w-2.5"
          aria-hidden
        />
        <div className="flex h-3.5 items-center gap-1.5 px-0.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              data-typing-dot
              className="h-1.5 w-1.5 rounded-full bg-gt-text-secondary/90"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
