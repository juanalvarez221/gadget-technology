"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/formatMoney";
import { uploadPaymentProof } from "@/lib/checkoutClient";
import { PAYMENT_PROOF_MAX_BYTES } from "@/lib/paymentProofUpload";
import { cn } from "@/lib/cn";

export interface ManualPaymentDetails {
  bank: string;
  accountType: string;
  accountNumber: string;
  holder: string;
  key: string;
  qrUrl: string | null;
}

/**
 * Copia al portapapeles. Los navegadores internos (Instagram, Facebook,
 * algunos WhatsApp) bloquean `navigator.clipboard`: ahí cae al método clásico.
 */
export async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // sigue con el respaldo
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function CopyRow({
  label,
  value,
  copyValue,
  highlight = false,
}: {
  label: string;
  /** Lo que se ve. */
  value: string;
  /** Lo que se copia (ej. el monto solo en dígitos). */
  copyValue?: string;
  highlight?: boolean;
}) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-gt-border bg-gt-bg/50 px-3 py-2.5">
      <div className="min-w-0">
        <p className="font-mono text-[10px] uppercase tracking-wider text-gt-text-muted">
          {label}
        </p>
        <p
          className={cn(
            "mt-0.5 select-all break-words font-mono text-sm font-medium",
            highlight ? "text-gt-yellow" : "text-foreground"
          )}
          data-copy-value={copyValue ?? value}
        >
          {value}
        </p>
        {state === "manual" ? (
          <p className="mt-1 text-[11px] text-gt-text-muted">
            Mantené presionado el dato para copiarlo.
          </p>
        ) : null}
      </div>
      <button
        type="button"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gt-border px-2.5 text-xs text-gt-text-secondary transition hover:border-gt-yellow/40 hover:text-gt-yellow"
        aria-label={`Copiar ${label}`}
        onClick={async () => {
          const ok = await copyText(copyValue ?? value);
          setState(ok ? "copied" : "manual");
          if (ok) window.setTimeout(() => setState("idle"), 1800);
        }}
      >
        {state === "copied" ? (
          <>
            <Check className="size-4 text-gt-success" />
            <span className="text-gt-success">Copiado</span>
          </>
        ) : (
          <Copy className="size-4" />
        )}
      </button>
    </div>
  );
}

const RESIZABLE = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Fotos de celular del comprobante suelen pasar de 6 MB: se reducen en el
 * navegador (lado mayor 2000 px, JPEG) antes de subir. PDF y capturas livianas
 * viajan tal cual.
 */
async function prepareProofFile(file: File): Promise<File> {
  if (!RESIZABLE.has(file.type) || file.size <= 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}

export function ManualPaymentPanel({
  reference,
  document: buyerDocument,
  subtotalCop,
  details,
  initialProofUploaded = false,
  rejectedReason = null,
  showTrackingLink = true,
  onUploaded,
}: {
  reference: string;
  /** Cédula del comprador: segundo factor para asociar el comprobante. */
  document: string;
  subtotalCop: number;
  details: ManualPaymentDetails;
  initialProofUploaded?: boolean;
  rejectedReason?: string | null;
  showTrackingLink?: boolean;
  onUploaded?: () => void;
}) {
  const [proofUploaded, setProofUploaded] = useState(initialProofUploaded);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const maxMb = Math.floor(PAYMENT_PROOF_MAX_BYTES / (1024 * 1024));

  return (
    <div className="space-y-4 rounded-xl border border-gt-border bg-gt-surface/60 p-4">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-wider text-gt-text-muted">
          Transferencia bancaria
        </p>
        <p className="mt-1 text-sm text-gt-text-secondary">
          Transferí exactamente{" "}
          <span className="font-mono font-semibold text-gt-yellow">
            {formatMoney(subtotalCop)}
          </span>{" "}
          (incluye el envío) y adjuntá el comprobante. Despachamos cuando
          vemos el dinero en la cuenta.
        </p>
      </div>

      {rejectedReason && !proofUploaded ? (
        <p
          role="alert"
          className="rounded-lg border border-gt-error/40 bg-gt-error/10 px-3 py-2.5 text-sm text-gt-error"
        >
          No pudimos validar el comprobante anterior: {rejectedReason}
        </p>
      ) : null}

      <div className="space-y-2">
        <CopyRow
          label="Monto exacto"
          value={formatMoney(subtotalCop)}
          copyValue={String(subtotalCop)}
          highlight
        />
        <CopyRow label="Banco" value={details.bank} />
        <CopyRow label="Tipo de cuenta" value={details.accountType} />
        <CopyRow
          label="Número de cuenta"
          value={details.accountNumber}
          copyValue={details.accountNumber.replace(/\D/g, "") || details.accountNumber}
        />
        <CopyRow label="Titular" value={details.holder} />
        {details.key ? <CopyRow label="Llave Bre-B" value={details.key} /> : null}
        <CopyRow label="Referencia (concepto)" value={reference} />
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-gt-text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-gt-yellow" />
        Verificá que el titular sea {details.holder}. Nunca te vamos a pedir
        transferir a otra cuenta ni por otro medio.
      </p>

      {details.qrUrl ? (
        <div className="rounded-lg border border-gt-border bg-gt-bg/40 p-3 text-center">
          <p className="mb-2 text-xs text-gt-text-muted">
            Escaneá el QR desde la app de tu banco
          </p>
          <div className="mx-auto w-fit rounded-lg bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={details.qrUrl}
              alt={`QR de pago a ${details.holder}`}
              width={240}
              height={240}
              className="block size-56 object-contain"
            />
          </div>
          <a
            href={details.qrUrl}
            download="QR-pagos-Gadget-Technology.jpg"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-gt-yellow hover:underline"
          >
            <Download className="size-3.5" />
            Descargar QR
          </a>
        </div>
      ) : null}

      <div
        className={cn(
          "rounded-lg border px-3 py-3",
          proofUploaded
            ? "border-gt-success/40 bg-gt-success/10"
            : "border-dashed border-gt-border bg-gt-bg/30"
        )}
      >
        {proofUploaded ? (
          <p className="flex items-center gap-2 text-sm text-gt-success" role="status">
            <Check className="size-4 shrink-0" />
            Comprobante recibido. Lo validamos contra la cuenta y te avisamos
            por correo.
          </p>
        ) : (
          <label className="flex cursor-pointer flex-col items-start gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
              <Upload className="size-4 text-gt-yellow" />
              Adjuntar comprobante
            </span>
            <span className="text-xs text-gt-text-muted">
              Captura o foto (JPG, PNG, WebP) o PDF · máx. {maxMb} MB
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              disabled={uploading}
              data-testid="payment-proof-input"
              onChange={async (e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (!picked) return;
                setUploading(true);
                setError(null);
                try {
                  const file = await prepareProofFile(picked);
                  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
                    throw new Error(
                      `El archivo pesa más de ${maxMb} MB. Enviá una captura de pantalla del comprobante.`
                    );
                  }
                  await uploadPaymentProof({ reference, document: buyerDocument, file });
                  setProofUploaded(true);
                  onUploaded?.();
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "No pudimos subir el comprobante"
                  );
                } finally {
                  setUploading(false);
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              className="pointer-events-none"
            >
              {uploading ? "Subiendo…" : "Elegir archivo"}
            </Button>
          </label>
        )}
        {error ? (
          <p className="mt-2 text-xs text-gt-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {showTrackingLink ? (
        <p className="text-xs text-gt-text-muted">
          ¿Transferís más tarde?{" "}
          <Link
            href={`/pedido?ref=${encodeURIComponent(reference)}`}
            className="font-medium text-gt-yellow hover:underline"
          >
            Seguí tu pedido y subí el comprobante desde aquí
          </Link>{" "}
          con tu referencia y cédula.
        </p>
      ) : null}
    </div>
  );
}
