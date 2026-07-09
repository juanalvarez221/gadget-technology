"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, ScanSearch, Send, X } from "lucide-react";
import { ChatMessage } from "@/components/advisor/ChatMessage";
import { chatbotPreviewMessages, chatbotQuickPrompts } from "@/data/chatbotMock";
import { AGENT_NAME, AGENT_ROLE } from "@/lib/constants";
import { cn } from "@/lib/cn";

const panelMotion = {
  initial: { opacity: 0, y: 16, scale: 0.96 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: [0.23, 1, 0.32, 1] },
  },
  exit: {
    opacity: 0,
    y: 12,
    scale: 0.98,
    transition: { duration: 0.2, ease: [0.77, 0, 0.175, 1] },
  },
};

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(timer);
    }

    toggleRef.current?.focus();
  }, [isOpen]);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-end px-4 pb-4 sm:px-6 sm:pb-6"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex flex-col items-end gap-3">
        <AnimatePresence>
          {isOpen && (
            <motion.section
              id={panelId}
              role="dialog"
              aria-modal="false"
              aria-labelledby={`${panelId}-title`}
              aria-describedby={`${panelId}-desc`}
              initial={panelMotion.initial}
              animate={panelMotion.animate}
              exit={panelMotion.exit}
              className={cn(
                "lab-card-glow lab-panel relative flex w-[min(100vw-2rem,24rem)] flex-col overflow-hidden rounded-2xl",
                "h-[min(32.5rem,calc(100dvh-7rem))] shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
              )}
            >
              <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden />

              <header className="relative z-10 flex items-start gap-3 border-b border-border/70 bg-surface/50 px-4 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gt-border-accent bg-gt-yellow-glow">
                  <ScanSearch className="h-5 w-5 text-gt-yellow" aria-hidden />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2
                      id={`${panelId}-title`}
                      className="truncate font-display text-sm font-bold tracking-tight text-foreground"
                    >
                      {AGENT_NAME}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gt-success/30 bg-gt-success/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-gt-success">
                      <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gt-success" aria-hidden />
                      En línea
                    </span>
                  </div>
                  <p id={`${panelId}-desc`} className="mt-0.5 text-xs text-muted">
                    {AGENT_ROLE}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-surface/60 text-muted transition hover:border-border hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
                  aria-label="Cerrar chat"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </header>

              <div className="relative z-10 flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                  {chatbotPreviewMessages.map((message) => (
                    <ChatMessage key={message.id} message={message} />
                  ))}

                  <div className="rounded-xl border border-dashed border-border/70 bg-background-secondary/40 px-3 py-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-widest text-gt-text-secondary">
                      Vista previa
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      El motor de conversación se conectará aquí.
                    </p>
                  </div>
                </div>

                <div className="border-t border-border/70 bg-background-secondary/70 px-4 py-3">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted">
                    Sugerencias rápidas
                  </p>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {chatbotQuickPrompts.map((prompt) => (
                      <span
                        key={prompt}
                        className="rounded-full border border-border/80 bg-surface/40 px-2.5 py-1 text-[11px] text-muted"
                      >
                        {prompt}
                      </span>
                    ))}
                  </div>

                  <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => event.preventDefault()}
                  >
                    <label htmlFor={`${panelId}-input`} className="sr-only">
                      Escribe tu mensaje
                    </label>
                    <input
                      ref={inputRef}
                      id={`${panelId}-input`}
                      type="text"
                      disabled
                      placeholder="Escribe tu mensaje…"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface/50 px-3 text-sm text-foreground placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled
                      aria-label="Enviar mensaje"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gt-border-accent bg-gt-yellow/90 text-gt-bg opacity-60 disabled:cursor-not-allowed"
                    >
                      <Send className="h-4 w-4" aria-hidden />
                    </button>
                  </form>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-label={isOpen ? "Cerrar asistente Gadget" : "Abrir asistente Gadget"}
          className={cn(
            "group relative inline-flex h-14 w-14 items-center justify-center rounded-2xl border transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg",
            isOpen
              ? "border-border bg-surface-elevated text-foreground shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
              : "border-gt-border-accent bg-gt-surface-elevated text-gt-yellow shadow-[0_0_0_1px_rgba(245,196,0,0.08)_inset,0_0_32px_rgba(245,196,0,0.18),0_16px_48px_rgba(0,0,0,0.5)] hover:border-gt-yellow/40 hover:bg-gt-surface hover:text-gt-yellow-hover"
          )}
        >
          {!isOpen && (
            <span
              className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-gt-bg bg-gt-success"
              aria-hidden
            >
              <span className="pulse-dot h-2 w-2 rounded-full bg-gt-success" />
            </span>
          )}

          <span className="relative">
            {isOpen ? (
              <X className="h-6 w-6 transition-transform duration-200" aria-hidden />
            ) : (
              <MessageCircle className="h-6 w-6 transition-transform duration-200 group-hover:scale-105" aria-hidden />
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
