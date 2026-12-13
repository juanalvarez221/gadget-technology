import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  isValidDocument,
  normalizeDocument,
} from "@/lib/checkoutIdentity";
import { checkCheckoutIdentityRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import {
  probeReturningDocument,
  unlockReturningProfile,
} from "@/modules/commerce/CheckoutIdentity.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function documentRateKey(document: string): string {
  return createHash("sha256")
    .update(normalizeDocument(document))
    .digest("hex")
    .slice(0, 24);
}

function text(value: unknown, max = 64): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * POST /api/checkout/identity
 * { action: "probe", document } → { returning }
 * { action: "unlock", document, dial, phone } → { unlocked, profile? }
 *
 * Unlock never distinguishes unknown document vs wrong phone in the client
 * message (same copy); probe only returns a boolean for the welcome dialog.
 */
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
    BODY_LIMITS.checkoutIdentity
  );
  if (!size.ok) {
    return NextResponse.json(
      { error: size.message },
      { status: size.status }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (!raw || typeof raw !== "object") {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const body = raw as Record<string, unknown>;
  const action = text(body.action, 16);
  const document = normalizeDocument(text(body.document, 32));

  if (!isValidDocument(document)) {
    return NextResponse.json(
      { error: "Documento inválido" },
      { status: 400 }
    );
  }

  const rate = await checkCheckoutIdentityRateLimit({
    ip: clientIp(request),
    documentKey: documentRateKey(document),
  });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en un momento." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      }
    );
  }

  if (action === "probe") {
    const result = await probeReturningDocument(document);
    return NextResponse.json({ returning: result.returning });
  }

  if (action === "unlock") {
    const dial = text(body.dial, 8) || "+57";
    const phone = text(body.phone, 32).replace(/[^\d\s-]/g, "");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 12) {
      return NextResponse.json(
        { error: "Celular inválido" },
        { status: 400 }
      );
    }

    const result = await unlockReturningProfile({ document, dial, phone });
    if (!result.ok) {
      return NextResponse.json({
        unlocked: false,
        message:
          "Ese celular no coincide con el que usaste antes. Revisalo o completá el formulario a mano.",
      });
    }

    return NextResponse.json({
      unlocked: true,
      profile: result.profile,
      message:
        "Listo. Revisá tus datos y actualizá lo que haya cambiado. la cédula se mantiene.",
    });
  }

  return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
}
