import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import {
  parseWompiEventBody,
  verifyWompiEventSignature,
} from "@/lib/wompi";
import {
  applyWompiTransactionEvent,
  readTransaction,
} from "@/modules/commerce/PaymentService.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Wompi events endpoint.
 *
 * Wompi retries any non-200 response up to 3 times over 24h, so permanent
 * conditions (unknown reference, malformed body after a valid signature) also
 * answer 200 to stop the retry loop. Only transient failures return 5xx.
 */

function logWebhook(fields: Record<string, unknown>) {
  console.info(JSON.stringify({ event: "wompi_webhook", ...fields }));
}

export async function POST(request: Request) {
  const eventsSecret = getServerEnv().wompiEventsSecret;
  if (!eventsSecret) {
    logWebhook({ outcome: "not_configured" });
    return NextResponse.json({ error: "Webhook no configurado" }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const event = parseWompiEventBody(raw);
  if (!event) {
    logWebhook({ outcome: "malformed" });
    return NextResponse.json({ error: "Evento inválido" }, { status: 400 });
  }

  if (!verifyWompiEventSignature(event, eventsSecret)) {
    logWebhook({ outcome: "bad_signature", type: event.event });
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  }

  if (event.event !== "transaction.updated") {
    logWebhook({ outcome: "ignored", type: event.event });
    return NextResponse.json({ received: true, outcome: "ignored" });
  }

  const transaction = readTransaction(event);

  try {
    const outcome = await applyWompiTransactionEvent(event);
    logWebhook({
      outcome,
      type: event.event,
      transactionId: transaction?.id,
      status: transaction?.status,
    });

    if (outcome === "unavailable") {
      return NextResponse.json(
        { error: "Persistencia no disponible" },
        { status: 503 }
      );
    }

    return NextResponse.json({ received: true, outcome });
  } catch {
    // Transient: let Wompi retry.
    return NextResponse.json(
      { error: "Error procesando el evento" },
      { status: 500 }
    );
  }
}
