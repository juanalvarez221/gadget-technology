import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  buildWompiCheckoutUrl,
  checksumsMatch,
  computeWompiEventChecksum,
  copToCents,
  createWompiIntegritySignature,
  parseWompiEventBody,
  resolveEventProperty,
  verifyWompiEventSignature,
  wompiExpirationIso,
} from "@/lib/wompi";

const INTEGRITY_SECRET = "prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6";
const EVENTS_SECRET = "prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z";

function sha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

describe("createWompiIntegritySignature", () => {
  it("hashes reference + amount + currency + secret in the documented order", () => {
    const signature = createWompiIntegritySignature({
      reference: "sk8-438k4-xmxm392-sn2m",
      amountInCents: 2_490_000,
      currency: "COP",
      integritySecret: INTEGRITY_SECRET,
    });

    expect(signature).toBe(
      sha256(`sk8-438k4-xmxm392-sn2m2490000COP${INTEGRITY_SECRET}`)
    );
  });

  it("inserts the expiration date before the secret when present", () => {
    const expirationTime = "2023-06-09T20:28:50.000Z";
    const signature = createWompiIntegritySignature({
      reference: "REF-1",
      amountInCents: 1000,
      currency: "COP",
      integritySecret: INTEGRITY_SECRET,
      expirationTime,
    });

    expect(signature).toBe(
      sha256(`REF-11000COP${expirationTime}${INTEGRITY_SECRET}`)
    );
  });

  it("changes when the amount changes", () => {
    const base = {
      reference: "REF-1",
      currency: "COP",
      integritySecret: INTEGRITY_SECRET,
    };
    expect(
      createWompiIntegritySignature({ ...base, amountInCents: 1000 })
    ).not.toBe(createWompiIntegritySignature({ ...base, amountInCents: 1001 }));
  });

  it("rejects non-integer or negative amounts", () => {
    const base = {
      reference: "REF-1",
      currency: "COP",
      integritySecret: INTEGRITY_SECRET,
    };
    expect(() =>
      createWompiIntegritySignature({ ...base, amountInCents: 10.5 })
    ).toThrow();
    expect(() =>
      createWompiIntegritySignature({ ...base, amountInCents: -1 })
    ).toThrow();
  });

  it("refuses to sign without a secret", () => {
    expect(() =>
      createWompiIntegritySignature({
        reference: "REF-1",
        amountInCents: 1000,
        currency: "COP",
        integritySecret: "",
      })
    ).toThrow();
  });
});

describe("wompiExpirationIso", () => {
  it("returns a future ISO-8601 timestamp", () => {
    const now = new Date("2026-10-01T20:00:00.000Z");
    expect(wompiExpirationIso(30, now)).toBe("2026-10-01T20:30:00.000Z");
  });
});

describe("copToCents", () => {
  it("multiplies integer pesos by 100", () => {
    expect(copToCents(49_500)).toBe(4_950_000);
    expect(copToCents(0)).toBe(0);
  });

  it("rejects fractional pesos (ADR-006)", () => {
    expect(() => copToCents(1500.5)).toThrow();
  });
});

describe("event checksum", () => {
  const event = {
    data: {
      transaction: {
        id: "1234-1610641025-49201",
        status: "APPROVED",
        amount_in_cents: 4_490_000,
        reference: "GT-TEST-1",
      },
    },
    signature: {
      properties: [
        "transaction.id",
        "transaction.status",
        "transaction.amount_in_cents",
      ],
      checksum: "",
    },
    timestamp: 1_530_291_411,
  };

  it("follows the documented concatenation from the Wompi guide", () => {
    const checksum = computeWompiEventChecksum(event, EVENTS_SECRET);
    expect(checksum).toBe(
      sha256(
        `1234-1610641025-49201APPROVED44900001530291411${EVENTS_SECRET}`
      )
    );
  });

  it("reads properties from the event body instead of a hardcoded list", () => {
    const reordered = {
      ...event,
      signature: {
        ...event.signature,
        properties: ["transaction.status", "transaction.id"],
      },
    };
    expect(computeWompiEventChecksum(reordered, EVENTS_SECRET)).toBe(
      sha256(`APPROVED1234-1610641025-492011530291411${EVENTS_SECRET}`)
    );
  });

  it("verifies a valid checksum and rejects a tampered one", () => {
    const checksum = computeWompiEventChecksum(event, EVENTS_SECRET);
    expect(
      verifyWompiEventSignature(
        { ...event, signature: { ...event.signature, checksum } },
        EVENTS_SECRET
      )
    ).toBe(true);

    const tampered = {
      ...event,
      data: {
        transaction: {
          ...(event.data.transaction as Record<string, unknown>),
          amount_in_cents: 1,
        },
      },
      signature: { ...event.signature, checksum },
    };
    expect(verifyWompiEventSignature(tampered, EVENTS_SECRET)).toBe(false);
  });

  it("rejects a checksum computed with a different secret", () => {
    const checksum = computeWompiEventChecksum(event, "another_secret");
    expect(
      verifyWompiEventSignature(
        { ...event, signature: { ...event.signature, checksum } },
        EVENTS_SECRET
      )
    ).toBe(false);
  });

  it("treats missing properties as empty strings", () => {
    expect(resolveEventProperty({ transaction: {} }, "transaction.nope")).toBe("");
    expect(resolveEventProperty({}, "a.b.c")).toBe("");
  });
});

describe("checksumsMatch", () => {
  it("is case-insensitive and length-safe", () => {
    expect(checksumsMatch("ABCDEF", "abcdef")).toBe(true);
    expect(checksumsMatch("abcdef", "abcde")).toBe(false);
    expect(checksumsMatch("", "")).toBe(false);
  });
});

describe("parseWompiEventBody", () => {
  it("accepts a well-formed event", () => {
    const parsed = parseWompiEventBody({
      event: "transaction.updated",
      data: { transaction: { id: "1" } },
      signature: { properties: ["transaction.id"], checksum: "abc" },
      timestamp: 1,
      sent_at: "2018-07-20T16:45:05.000Z",
    });
    expect(parsed?.event).toBe("transaction.updated");
  });

  it("rejects bodies without a usable signature block", () => {
    expect(parseWompiEventBody(null)).toBeNull();
    expect(parseWompiEventBody({ event: "x", data: {}, timestamp: 1 })).toBeNull();
    expect(
      parseWompiEventBody({
        event: "x",
        data: {},
        timestamp: "not-a-number",
        signature: { properties: [], checksum: "a" },
      })
    ).toBeNull();
    expect(
      parseWompiEventBody({
        event: "x",
        data: {},
        timestamp: 1,
        signature: { properties: [1], checksum: "a" },
      })
    ).toBeNull();
  });
});

describe("buildWompiCheckoutUrl", () => {
  it("returns null without a public key so the WhatsApp path can take over", () => {
    expect(
      buildWompiCheckoutUrl({
        publicKey: "",
        currency: "COP",
        amountInCents: 1000,
        reference: "REF",
        signature: "sig",
      })
    ).toBeNull();
  });

  it("includes the integrity signature in the query string", () => {
    const url = buildWompiCheckoutUrl({
      publicKey: "pub_test_123",
      currency: "COP",
      amountInCents: 4_950_000,
      reference: "GT-ABC",
      signature: "deadbeef",
      redirectUrl: "https://example.com/checkout?order=GT-ABC",
      customerEmail: "test@example.com",
      customerFullName: "Ana Pérez",
    });

    const parsed = new URL(url!);
    expect(parsed.origin + parsed.pathname).toBe("https://checkout.wompi.co/p/");
    expect(parsed.searchParams.get("signature:integrity")).toBe("deadbeef");
    expect(parsed.searchParams.get("amount-in-cents")).toBe("4950000");
    expect(parsed.searchParams.get("reference")).toBe("GT-ABC");
    expect(parsed.searchParams.get("customer-data:full-name")).toBe("Ana Pérez");
  });

  it("includes expiration time in the integrity hash when present", () => {
    const expirationTime = "2026-10-01T21:00:00.000Z";
    const url = buildWompiCheckoutUrl({
      publicKey: "pub_test_123",
      currency: "COP",
      amountInCents: 1000,
      reference: "REF",
      signature: "sig",
      expirationTime,
    });
    expect(new URL(url!).searchParams.get("expiration-time")).toBe(expirationTime);
  });
});

describe("fetchWompiTransaction", () => {
  it("accepts Wompi-style transaction ids", async () => {
    const { WOMPI_TRANSACTION_ID_PATTERN } = await import("@/lib/wompi");
    expect(WOMPI_TRANSACTION_ID_PATTERN.test("01HQXYZ123ABCDEF")).toBe(true);
    expect(WOMPI_TRANSACTION_ID_PATTERN.test("bad id")).toBe(false);
    expect(WOMPI_TRANSACTION_ID_PATTERN.test("short")).toBe(false);
  });

  it("does not call Wompi for an invalid transaction id", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { fetchWompiTransaction } = await import("@/lib/wompi");
    const result = await fetchWompiTransaction({
      transactionId: "nope",
      privateKey: "prv_test",
      publicKey: "pub_test_x",
    });
    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("points production public keys at the live Wompi API", async () => {
    const { wompiTransactionsApiBase } = await import("@/lib/wompi");
    expect(wompiTransactionsApiBase("pub_prod_abc")).toBe(
      "https://production.wompi.co"
    );
    expect(wompiTransactionsApiBase("pub_test_abc")).toBe(
      "https://sandbox.wompi.co"
    );
  });
});
