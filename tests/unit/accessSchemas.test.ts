import { describe, expect, it } from "vitest";
import {
  grantAccessSchema,
  revokeAccessSchema,
} from "@/modules/admin/access/accessSchemas";

describe("grantAccessSchema", () => {
  it("accepts a valid grant payload", () => {
    const parsed = grantAccessSchema.safeParse({
      email: "ops@gadgettechnology.com.co",
      password: "super-secret-12",
      displayName: "Ops",
      role: "catalog_manager",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects short passwords and unknown roles", () => {
    expect(
      grantAccessSchema.safeParse({
        email: "ops@gadgettechnology.com.co",
        password: "short",
        displayName: "",
        role: "catalog_manager",
      }).success
    ).toBe(false);
    expect(
      grantAccessSchema.safeParse({
        email: "ops@gadgettechnology.com.co",
        password: "super-secret-12",
        displayName: "",
        role: "root",
      }).success
    ).toBe(false);
  });
});

describe("revokeAccessSchema", () => {
  it("requires a uuid and a known role", () => {
    expect(
      revokeAccessSchema.safeParse({
        userId: "not-a-uuid",
        role: "admin",
      }).success
    ).toBe(false);
    expect(
      revokeAccessSchema.safeParse({
        userId: "550e8400-e29b-41d4-a716-446655440000",
        role: "support",
      }).success
    ).toBe(true);
  });
});
