import { getActor } from "@/lib/auth/authorize.server";
import { can } from "@/lib/auth/permissions";
import {
  isSafePaymentProofFilename,
  paymentProofContentType,
  sniffPaymentProofKind,
} from "@/lib/paymentProofUpload";
import { readPaymentProofFile } from "@/modules/commerce/paymentProofUpload.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const actor = await getActor();
  if (!actor || !can(actor.roles, "orders:read")) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { filename } = await context.params;
  if (!isSafePaymentProofFilename(filename)) {
    return new Response("Not found", { status: 404 });
  }

  const body = await readPaymentProofFile(filename);
  if (!body) {
    return new Response("Not found", { status: 404 });
  }

  const kind = sniffPaymentProofKind(body);
  if (!kind) {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": paymentProofContentType(kind),
    "Content-Length": String(body.byteLength),
    "Cache-Control": "private, no-store",
    "Content-Disposition": `inline; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
  // Imágenes: sin scripts ni contexto propio. El visor de PDF del navegador
  // no funciona en sandbox, así que a los PDF no se les aplica.
  if (kind !== "pdf") {
    headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; sandbox";
  }

  return new Response(new Uint8Array(body), { status: 200, headers });
}
