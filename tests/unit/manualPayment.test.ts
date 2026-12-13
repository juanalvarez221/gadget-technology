import { afterEach, describe, expect, it, vi } from "vitest";
import { getManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";
import {
  isSafePaymentProofFilename,
  sniffPaymentProofKind,
} from "@/lib/paymentProofUpload";

describe("manualPayment config", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exposes placeholder bank details by default and no key", () => {
    vi.stubEnv("NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_NUMBER", "");
    vi.stubEnv("NEXT_PUBLIC_MANUAL_PAYMENT_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_MANUAL_PAYMENT_HOLDER", "");
    const cfg = getManualPaymentPublicConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.accountNumber).toBe("000000");
    expect(cfg.key).toBe("");
    expect(cfg.holder.length).toBeGreaterThan(0);
  });

  it("reads the real account from the environment", () => {
    vi.stubEnv("NEXT_PUBLIC_MANUAL_PAYMENT_BANK", "Bancolombia");
    vi.stubEnv("NEXT_PUBLIC_MANUAL_PAYMENT_ACCOUNT_NUMBER", "12345678901");
    const cfg = getManualPaymentPublicConfig();
    expect(cfg.bank).toBe("Bancolombia");
    expect(cfg.accountNumber).toBe("12345678901");
  });
});

describe("paymentProof sniff", () => {
  it("detects jpeg and pdf headers", () => {
    expect(sniffPaymentProofKind(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe(
      "jpeg"
    );
    expect(
      sniffPaymentProofKind(
        Uint8Array.of(0x25, 0x50, 0x44, 0x46, 0x2d) // %PDF-
      )
    ).toBe("pdf");
  });

  it("accepts safe proof filenames", () => {
    expect(isSafePaymentProofFilename("gt-abc-12345678-xyz.jpg")).toBe(true);
    expect(isSafePaymentProofFilename("../etc/passwd")).toBe(false);
    expect(isSafePaymentProofFilename("proof.pdf")).toBe(true);
  });
});
