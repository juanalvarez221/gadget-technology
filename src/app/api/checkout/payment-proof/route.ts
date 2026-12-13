import { NextResponse } from "next/server";
import { attachPaymentProof } from "@/modules/commerce/PaymentService.server";
import { savePaymentProofFile } from "@/modules/commerce/paymentProofUpload.server";
import {
  checkCheckoutIdentityRateLimit,
  checkCheckoutRateLimit,
} from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request) {
  const originGuard = assertSameOriginRequest(request);
  if (!originGuard.ok) {
    return NextResponse.json(
      { error: originGuard.message },
      { status: originGuard.status }
    );
  }

  const size = assertRequestBodyWithinLimit(
    request,
    BODY_LIMITS.paymentProof
  );
  if (!size.ok) {
    return NextResponse.json(
      { error: size.message },
      { status: size.status }
    );
  }

  const rate = await checkCheckoutRateLimit({ ip: clientIp(request) });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en un momento." },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulario inválido" }, { status: 400 });
  }

  const reference = String(formData.get("reference") ?? "")
    .trim()
    .toUpperCase();
  if (!/^GT-[A-Z0-9]+-[A-F0-9]{8}$/.test(reference)) {
    return NextResponse.json(
      { error: "Referencia de pedido inválida" },
      { status: 400 }
    );
  }

  // La cédula del comprador es el segundo factor: la referencia sola no basta.
  const document = String(formData.get("document") ?? "").replace(/\D/g, "");
  if (document.length < 6 || document.length > 12) {
    return NextResponse.json(
      { error: "Escribí la cédula con la que hiciste el pedido" },
      { status: 400 }
    );
  }

  const perOrder = await checkCheckoutIdentityRateLimit({
    ip: clientIp(request),
    documentKey: `proof:${reference}`,
  });
  if (!perOrder.success) {
    return NextResponse.json(
      { error: "Demasiados intentos para este pedido. Esperá un momento." },
      { status: 429, headers: { "Retry-After": String(perOrder.retryAfterSec) } }
    );
  }

  const fileValue = formData.get("proof");
  if (!fileValue || typeof fileValue !== "object" || !("arrayBuffer" in fileValue)) {
    return NextResponse.json(
      { error: "Adjuntá el comprobante (imagen o PDF)" },
      { status: 400 }
    );
  }
  const file = fileValue as File;
  if (file.size <= 0) {
    return NextResponse.json({ error: "Archivo vacío" }, { status: 400 });
  }

  const saved = await savePaymentProofFile(file, reference);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.message }, { status: 400 });
  }

  const attached = await attachPaymentProof({
    reference,
    document,
    proofUrl: saved.url,
    sha256: saved.sha256,
  });
  if (!attached.ok) {
    const { unlink } = await import("node:fs/promises");
    const { paymentProofsAbsoluteDir } = await import(
      "@/modules/commerce/paymentProofUpload.server"
    );
    const path = await import("node:path");
    // El archivo no quedó asociado a ningún pedido: no se conserva.
    await unlink(path.join(paymentProofsAbsoluteDir(), saved.filename)).catch(
      () => undefined
    );
    return NextResponse.json(
      { error: attached.message },
      {
        status:
          attached.error === "not_found"
            ? 404
            : attached.error === "unavailable"
              ? 503
              : attached.error === "too_many_attempts"
                ? 429
                : 409,
      }
    );
  }

  // Al cliente no se le devuelve la ruta interna del archivo.
  return NextResponse.json({ ok: true, reference });
}
