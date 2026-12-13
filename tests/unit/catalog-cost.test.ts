import { describe, expect, it } from "vitest";
import { createProductSchema } from "@/modules/admin/catalog/catalogSchemas";

const valid = {
  name: "Mouse G203",
  brand: "Logitech",
  category: "mouses",
  sku: "M1",
  priceCop: "89000",
  costCop: "50000",
  supplierOrderable: "true" as const,
  condition: "new" as const,
  usageProfile: "general" as const,
  certainty: "medio" as const,
  variant: "standard" as const,
  image: "/products/demo.jpg",
};

describe("catalog product cost schema", () => {
  it("accepts purchase cost and SKU", () => {
    const parsed = createProductSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.costCop).toBe(50000);
    expect(parsed.data.sku).toBe("M1");
    expect(parsed.data.supplierOrderable).toBe(true);
  });

  it("treats empty purchase cost as null", () => {
    const parsed = createProductSchema.safeParse({ ...valid, costCop: "", sku: "" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.costCop).toBeNull();
  });

  it("rejects a negative purchase cost", () => {
    const parsed = createProductSchema.safeParse({ ...valid, costCop: "-1" });
    expect(parsed.success).toBe(false);
  });

  it("accepts an exact sale price that is not a multiple of 1000", () => {
    const parsed = createProductSchema.safeParse({
      ...valid,
      priceCop: "274230",
      costCop: "198500",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.priceCop).toBe(274230);
    expect(parsed.data.costCop).toBe(198500);
  });

  it("accepts Colombian thousand separators", () => {
    const parsed = createProductSchema.safeParse({
      ...valid,
      priceCop: "274.230",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.priceCop).toBe(274230);
  });
});
