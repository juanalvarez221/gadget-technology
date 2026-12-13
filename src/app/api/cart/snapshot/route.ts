import { NextResponse } from "next/server";
import { catalogAls } from "@/lib/catalog/runtime";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import {
  CART_SESSION_COOKIE,
  cartSessionCookieOptions,
  cartSnapshotUpsertSchema,
  readCartSessionToken,
  upsertCartSnapshot,
} from "@/modules/commerce/CartSnapshot.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Strategic cart snapshot upsert.
 * - Saves non-empty carts (sync / beacon / checkout).
 * - Attaches contact only when the client sends it (after checkout contact step).
 * - Cookie `gt_cart_sid` binds the browser without storing PII in the cookie.
 */
export async function POST(request: Request) {
  const originCheck = assertSameOriginRequest(request);
  if (!originCheck.ok) {
    const site = request.headers.get("sec-fetch-site");
    // sendBeacon often omits Origin; same-site is enough with cookie binding.
    if (site !== "same-origin" && site !== "same-site" && site !== "none") {
      return NextResponse.json(
        { error: originCheck.message },
        { status: originCheck.status }
      );
    }
  }

  const sizeCheck = assertRequestBodyWithinLimit(request, BODY_LIMITS.inspector);
  if (!sizeCheck.ok) {
    return NextResponse.json(
      { error: sizeCheck.message },
      { status: sizeCheck.status }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = cartSnapshotUpsertSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload de carrito inválido." },
      { status: 400 }
    );
  }

  const token = readCartSessionToken(request);
  const snapshot = await getCatalogSnapshot();
  const result = await catalogAls.run(snapshot, () =>
    upsertCartSnapshot(token, parsed.data)
  );

  const response = NextResponse.json(
    { ok: true, saved: result.saved, id: result.id },
    { headers: { "Cache-Control": "no-store" } }
  );

  if (result.issuedToken) {
    response.cookies.set(
      CART_SESSION_COOKIE,
      result.issuedToken,
      cartSessionCookieOptions()
    );
  }

  return response;
}
