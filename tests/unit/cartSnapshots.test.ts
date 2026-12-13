import { describe, expect, it } from "vitest";
import {
  cartSnapshotUpsertSchema,
  createCartSessionToken,
  hashCartSessionToken,
} from "@/modules/commerce/CartSnapshot.server";

describe("cart snapshots", () => {
  it("mints opaque cart tokens", () => {
    const a = createCartSessionToken();
    const b = createCartSessionToken();
    expect(a).not.toBe(b);
    expect(hashCartSessionToken(a)).toHaveLength(64);
  });

  it("accepts strategic sync payloads without contact", () => {
    const parsed = cartSnapshotUpsertSchema.safeParse({
      lines: [{ slug: "logitech-c920s-pro", qty: 1 }],
      source: "beacon",
      checkoutStep: "cart",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid email contact", () => {
    const parsed = cartSnapshotUpsertSchema.safeParse({
      lines: [{ slug: "logitech-c920s-pro", qty: 1 }],
      email: "not-an-email",
      source: "contact",
    });
    expect(parsed.success).toBe(false);
  });
});
