"use client";

import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Loader2,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { isValidPhone } from "@/lib/checkout";
import type { ReturningProfile } from "@/lib/checkoutIdentity";

export type { ReturningProfile };

interface ReturningCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: string;
  dial: string;
  onUnlocked: (profile: ReturningProfile) => void;
  onSkip: () => void;
}

type Phase = "welcome" | "verify" | "success" | "mismatch";

export function ReturningCustomerDialog({
  open,
  onOpenChange,
  document,
  dial,
  onUnlocked,
  onSkip,
}: ReturningCustomerDialogProps) {
  const [phase, setPhase] = useState<Phase>("welcome");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [orderCount, setOrderCount] = useState(0);
  const phoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // Reset verification UI when the same customer re-opens the dialog.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- open/document are the external trigger
    setPhase("welcome");
    setPhone("");
    setError(null);
    setPending(false);
  }, [open, document]);

  useEffect(() => {
    if (open && phase === "verify") {
      const t = window.setTimeout(() => phoneRef.current?.focus(), 180);
      return () => window.clearTimeout(t);
    }
  }, [open, phase]);

  async function unlock() {
    if (!isValidPhone(phone)) {
      setError("Ingresá un celular válido");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout/identity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unlock",
          document,
          dial,
          phone,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        unlocked?: boolean;
        profile?: ReturningProfile;
        message?: string;
        error?: string;
      } | null;

      if (!res.ok) {
        setError(data?.error ?? "No pudimos verificar ahora.");
        return;
      }
      if (!data?.unlocked || !data.profile) {
        setPhase("mismatch");
        setError(data?.message ?? null);
        return;
      }
      setOrderCount(data.profile.orderCount);
      setPhase("success");
      window.setTimeout(() => {
        onUnlocked(data.profile!);
        onOpenChange(false);
      }, 900);
    } catch {
      setError("Sin conexión. Probá de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 w-[min(100vw-1.5rem,26rem)] overflow-hidden rounded-2xl border border-gt-border-accent bg-gt-bg outline-none",
            "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
            "shadow-[0_24px_80px_rgba(0,0,0,0.55)]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          )}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-80"
            aria-hidden
            style={{
              background:
                "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(255,120,0,0.18), transparent 60%)",
            }}
          />

          <header className="relative flex items-start justify-between gap-3 border-b border-gt-yellow/15 px-5 py-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-gt-yellow">
                <Sparkles className="size-3.5" aria-hidden />
                Cliente Gadget
              </p>
              <DialogPrimitive.Title className="mt-1 font-display text-lg font-bold tracking-tight text-foreground">
                {phase === "success"
                  ? "Identidad confirmada"
                  : phase === "mismatch"
                    ? "No coincidió el celular"
                    : "¡Ya compraste con nosotros!"}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1.5 text-sm leading-relaxed text-gt-text-secondary">
                {phase === "welcome" || phase === "verify"
                  ? "Con esta cédula ya tenés historial. Confirmá tu celular para cargar los datos. después podés actualizar lo que cambió."
                  : phase === "success"
                    ? "Revisá el formulario y editá lo que necesites. La cédula se mantiene como tu identificador."
                    : "Podés reintentar con el número anterior o completar el checkout a mano."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-gt-border text-muted transition hover:border-gt-border-accent hover:text-foreground"
              aria-label="Cerrar"
            >
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </header>

          <div className="relative space-y-4 px-5 py-5">
            {phase === "welcome" ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="flex items-center gap-3 rounded-xl border border-gt-border bg-gt-surface/70 px-3.5 py-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-gt-yellow/15 text-gt-yellow">
                    <BadgeCheck className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-foreground">Compra rápida y segura</p>
                    <p className="text-gt-text-secondary">
                      Solo pedimos el celular que usaste la última vez.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  className="h-11 w-full rounded-xl bg-gt-yellow font-semibold text-gt-bg hover:bg-gt-yellow-hover"
                  onClick={() => setPhase("verify")}
                >
                  Confirmar identidad
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    onSkip();
                    onOpenChange(false);
                  }}
                  className="w-full text-center text-sm text-gt-text-secondary underline-offset-2 hover:text-foreground hover:underline"
                >
                  Prefiero llenar todo de nuevo
                </button>
              </motion.div>
            ) : null}

            {phase === "verify" || phase === "mismatch" ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-3"
              >
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Celular de la compra anterior</span>
                  <div className="flex gap-2">
                    <div className="inline-flex h-12 shrink-0 items-center rounded-xl border border-gt-border bg-gt-surface/60 px-3.5 font-mono text-sm text-gt-yellow">
                      {dial}
                    </div>
                    <Input
                      ref={phoneRef}
                      className="h-12 flex-1 rounded-xl border-gt-border bg-gt-surface"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/[^\d\s-]/g, ""))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void unlock();
                        }
                      }}
                      placeholder="300 123 4567"
                      disabled={pending}
                    />
                  </div>
                </label>

                {error ? (
                  <p className="text-xs font-medium text-gt-error" role="alert">
                    {error}
                  </p>
                ) : (
                  <p className="flex items-start gap-1.5 text-xs text-gt-text-muted">
                    <Shield className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    Sin el celular correcto no mostramos ni editamos tus datos guardados.
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <Button
                    type="button"
                    disabled={pending}
                    className="h-11 w-full rounded-xl bg-gt-yellow font-semibold text-gt-bg hover:bg-gt-yellow-hover"
                    onClick={() => void unlock()}
                  >
                    {pending ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                        Verificando…
                      </span>
                    ) : (
                      "Desbloquear y autocompletar"
                    )}
                  </Button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      onSkip();
                      onOpenChange(false);
                    }}
                    className="w-full text-center text-sm text-gt-text-secondary underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50"
                  >
                    Continuar sin autocompletar
                  </button>
                </div>
              </motion.div>
            ) : null}

            {phase === "success" ? (
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex flex-col items-center gap-3 py-6 text-center"
              >
                <span className="inline-flex size-14 items-center justify-center rounded-full bg-gt-yellow/20 text-gt-yellow">
                  <BadgeCheck className="size-7" aria-hidden />
                </span>
                <p className="text-sm text-gt-text-secondary">
                  {orderCount > 1
                    ? `${orderCount} pedidos previos · cargando ficha`
                    : "Cargando tu ficha…"}
                </p>
              </motion.div>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
