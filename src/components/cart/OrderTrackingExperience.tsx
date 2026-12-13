"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, MessageCircle, PackageSearch, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ManualPaymentPanel } from "@/components/cart/ManualPaymentPanel";
import { formatMoney } from "@/lib/formatMoney";
import { WHATSAPP_NUMBER } from "@/lib/whatsapp";
import { cn } from "@/lib/cn";
import type { CustomerOrderView } from "@/modules/commerce/CustomerOrderLookup.server";

const REFERENCE_PATTERN = /^GT-[A-Z0-9]+-[A-F0-9]{8}$/;

const PAYMENT_LABEL: Record<CustomerOrderView["paymentMethod"], string> = {
  cod: "Contraentrega",
  manual: "Transferencia bancaria",
  wompi: "Wompi",
  unknown: "Por confirmar",
};

async function fetchOrder(reference: string, document: string) {
  const response = await fetch("/api/orders/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference, document }),
  });
  const payload = (await response.json().catch(() => null)) as {
    order?: CustomerOrderView;
    error?: string;
  } | null;
  if (!response.ok || !payload?.order) {
    throw new Error(payload?.error || "No pudimos consultar el pedido.");
  }
  return payload.order;
}

export function OrderTrackingExperience({
  initialReference = "",
}: {
  initialReference?: string;
}) {
  const [reference, setReference] = useState(initialReference.toUpperCase());
  const [document, setDocument] = useState("");
  const [order, setOrder] = useState<CustomerOrderView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const docRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialReference) docRef.current?.focus();
  }, [initialReference]);

  const lookup = useCallback(async () => {
    const ref = reference.trim().toUpperCase();
    const doc = document.replace(/\D/g, "");
    if (!REFERENCE_PATTERN.test(ref)) {
      setError("La referencia tiene la forma GT-XXXXXXX-XXXXXXXX (está en tu correo).");
      return;
    }
    if (doc.length < 6) {
      setError("Escribí la cédula con la que hiciste el pedido.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setOrder(await fetchOrder(ref, doc));
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : "No pudimos consultar el pedido.");
    } finally {
      setLoading(false);
    }
  }, [reference, document]);

  const waHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hola, quiero consultar mi pedido ${order?.reference ?? reference}.`
  )}`;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-gt-yellow">
          Seguimiento
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground sm:text-3xl">
          Estado de tu pedido
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gt-text-secondary">
          Con la referencia del pedido y tu cédula ves en qué va, y si pagás por
          transferencia, subís el comprobante desde aquí.
        </p>
      </header>

      <form
        className="mt-6 grid gap-3 rounded-2xl border border-gt-border bg-gt-surface/70 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup();
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-foreground">Referencia</span>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase().trim())}
            placeholder="GT-…"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            className="h-12 font-mono uppercase"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-foreground">Cédula</span>
          <Input
            ref={docRef}
            value={document}
            onChange={(e) => setDocument(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
            placeholder="Solo números"
            className="h-12 font-mono"
          />
        </label>
        <Button type="submit" className="h-12" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageSearch className="h-4 w-4" />}
          Consultar
        </Button>
      </form>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl border border-gt-error/40 bg-gt-error/10 px-4 py-3 text-sm text-gt-error">
          {error}
        </p>
      ) : null}

      {order ? (
        <section className="mt-8 space-y-6" aria-live="polite">
          <div className="rounded-2xl border border-gt-border-accent bg-gt-surface px-5 py-5">
            <p className="font-mono text-xs text-gt-yellow">{order.reference}</p>
            <h2 className="mt-1 text-xl font-semibold text-foreground">{order.headline}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-gt-text-secondary">{order.body}</p>

            {order.status !== "cancelled" && order.status !== "refunded" ? (
              <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Avance del pedido">
                {order.journey.map((step) => (
                  <li key={step.key} className="space-y-1.5">
                    <span
                      className={cn(
                        "block h-1.5 rounded-full",
                        step.state === "done" && "bg-gt-success",
                        step.state === "current" && "bg-gt-yellow",
                        step.state === "upcoming" && "bg-gt-border"
                      )}
                    />
                    <span
                      className={cn(
                        "block text-[11px]",
                        step.state === "upcoming" ? "text-gt-text-muted" : "text-foreground"
                      )}
                    >
                      {step.state === "done" ? <Check className="mr-0.5 inline h-3 w-3" /> : null}
                      {step.label}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>

          {order.manualPayment && order.payment.canUploadProof ? (
            <ManualPaymentPanel
              key={`${order.payment.proofUploaded}-${order.payment.attemptsLeft}`}
              reference={order.reference}
              document={document}
              subtotalCop={order.totalCop}
              details={order.manualPayment}
              initialProofUploaded={order.payment.proofUploaded}
              rejectedReason={order.payment.rejectedReason}
              showTrackingLink={false}
              onUploaded={() => void lookup()}
            />
          ) : null}

          {order.manualPayment && !order.payment.canUploadProof ? (
            <p className="rounded-xl border border-gt-border bg-gt-bg/40 px-4 py-3 text-sm text-gt-text-secondary">
              Llegaste al máximo de comprobantes para este pedido. Escribinos por WhatsApp y lo
              resolvemos.
            </p>
          ) : null}

          <div className="overflow-hidden rounded-2xl border border-gt-border bg-gt-surface/80">
            <ul className="divide-y divide-gt-border/70">
              {order.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex justify-between gap-3 px-5 py-3 text-sm">
                  <span className="min-w-0 text-foreground">
                    {item.name}
                    <span className="ml-1 font-mono text-xs text-gt-text-muted">× {item.quantity}</span>
                  </span>
                  <span className="shrink-0 font-mono text-foreground">
                    {formatMoney(item.unitPriceCop * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-gt-border px-5 py-4 text-sm">
              {order.discountCop > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-gt-text-secondary">Descuento</dt>
                  <dd className="font-mono text-gt-success">−{formatMoney(order.discountCop)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-gt-text-secondary">
                  Envío{order.city ? ` a ${order.city}` : ""}
                  {order.shippingEta ? (
                    <span className="block text-[11px] text-gt-text-muted">{order.shippingEta}</span>
                  ) : null}
                </dt>
                <dd className="font-mono text-foreground">
                  {order.shippingCop > 0 ? formatMoney(order.shippingCop) : "Gratis"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gt-text-secondary">Pago</dt>
                <dd className="text-foreground">{PAYMENT_LABEL[order.paymentMethod]}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-gt-border pt-3">
                <dt className="font-medium text-foreground">Total</dt>
                <dd className="font-mono text-xl font-bold text-gt-yellow">{formatMoney(order.totalCop)}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="outline" className="min-h-12 flex-1">
              <a href={waHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-4 w-4" />
                Hablar con el equipo
              </a>
            </Button>
          </div>
        </section>
      ) : (
        <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-gt-text-muted">
          <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gt-yellow" />
          La referencia está en el correo de confirmación y en la pantalla final de la compra.
        </p>
      )}
    </div>
  );
}
