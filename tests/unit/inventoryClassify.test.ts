import { describe, expect, it } from "vitest";
import { splitFulfillment } from "@/modules/inventory/supplierNeedsMath";
import {
  classifyInventoryRow,
  inferCategory,
  inferBrand,
  inferCondition,
  shouldSkipRow,
} from "@/lib/catalog/inventoryClassify";
import {
  canSellProduct,
  getProductAvailability,
} from "@/lib/inventoryAvailability";

describe("splitFulfillment", () => {
  it("ships entirely from bodega when sellable covers the qty", () => {
    expect(
      splitFulfillment({ quantity: 2, sellable: 5, supplierOrderable: true })
    ).toEqual({ fromStock: 2, fromSupplier: 0, sellable: true });
  });

  it("splits bodega + proveedor when stock is short", () => {
    expect(
      splitFulfillment({ quantity: 5, sellable: 2, supplierOrderable: true })
    ).toEqual({ fromStock: 2, fromSupplier: 3, sellable: true });
  });

  it("orders 100% from supplier when bodega is empty", () => {
    expect(
      splitFulfillment({ quantity: 1, sellable: 0, supplierOrderable: true })
    ).toEqual({ fromStock: 0, fromSupplier: 1, sellable: true });
  });

  it("still opens an ops sourcing need when bodega is empty", () => {
    expect(
      splitFulfillment({ quantity: 1, sellable: 0, supplierOrderable: false })
    ).toEqual({ fromStock: 0, fromSupplier: 1, sellable: true });
  });
});

describe("inventoryClassify", () => {
  it("skips food and zero price", () => {
    expect(
      shouldSkipRow({ sku: "X", name: "PAPA CAPIRA", priceCop: 1000, stock: 50 })
    ).toBe("fuera de catálogo");
    expect(
      shouldSkipRow({ sku: "X", name: "Mouse", priceCop: 0, stock: 1 })
    ).toBe("sin precio de venta");
  });

  it("classifies a laptop with extracted specs and professional copy", () => {
    const p = classifyInventoryRow({
      sku: "HP14R7",
      name: "PORTATIL HP 14 TACTIL RYZEN 7 SSD 256GB RAM 16GB LECTOR DE HUELLA",
      priceCop: 2_890_000,
      stock: 8,
    });
    expect(p).not.toBeNull();
    expect(p!.category).toBe("portatiles");
    expect(p!.brand).toBe("HP");
    expect(p!.filterSpecs.ramGb).toBe(16);
    expect(p!.onHand).toBe(8);
    expect(p!.supplierOrderable).toBe(true);
    expect(p!.verdict.toLowerCase()).not.toContain("excelente calidad");
    expect(p!.verdict).toMatch(/16 GB/i);
    expect(p!.specsHighlight.some((s) => /RAM/i.test(s))).toBe(true);
  });

  it("keeps zero-stock SKUs sellable via supplier", () => {
    const p = classifyInventoryRow({
      sku: "G305",
      name: "MOUSE G305 LOGITECH",
      priceCop: 189_000,
      stock: 0,
    });
    expect(p!.onHand).toBe(0);
    expect(p!.category).toBe("mouses");
    expect(p!.brand).toBe("Logitech");
    expect(canSellProduct(p!)).toBe(true);
    expect(getProductAvailability(p!).tone).toBe("supplier");
    expect(getProductAvailability(p!).label).toBe("Disponible");
    expect(getProductAvailability(p!).detail).toBe("Envío a todo el país.");
    expect(p!.verdict.toLowerCase()).not.toMatch(/bodega|proveedor|bajo pedido/);
    expect(p!.name).toMatch(/Logitech/i);
  });

  it("never tells the storefront a SKU is agotado", () => {
    const availability = getProductAvailability({
      onHand: 0,
      supplierOrderable: false,
    });
    expect(canSellProduct({ onHand: 0, supplierOrderable: false })).toBe(true);
    expect(availability.label).toBe("Disponible");
    expect(availability.tone).not.toBe("out");
    expect(`${availability.label} ${availability.detail}`.toLowerCase()).not.toMatch(
      /agotado|sin existencias/
    );
  });

  it("marks refurbished from 2da / X HP naming", () => {
    expect(inferCondition("AIO X HP I7 10TH", "AIO X HP")).toBe("refurbished");
    expect(inferCategory("MONITOR ACER 22 100HZ", "M1")).toBe("monitores");
    expect(inferBrand("SSD 1 TB ADATA SATA", "ADATA")).toBe("ADATA");
    expect(inferCategory("REGULADOR 2000VA", "R1")).toBe("energia");
    expect(inferCategory("ADAPTADOR WIFI", "W1")).toBe("redes");
    expect(inferCategory("TECLADO LOGITECH K400", "K400")).toBe("teclados");
  });

  it("does not classify laptop batteries or chargers as portátiles", () => {
    expect(inferCategory("Batería de Portátil Lenovo ThinkPad", "BAT1")).toBe(
      "accesorios"
    );
    expect(inferCategory("CARGADOR PORTATIL HP", "CHG1")).toBe("accesorios");
    const battery = classifyInventoryRow({
      sku: "BAT-TP",
      name: "Batería de Portátil Lenovo ThinkPad",
      priceCop: 400_000,
      stock: 2,
    });
    expect(battery?.category).toBe("accesorios");
    expect(battery?.verdict.toLowerCase()).toMatch(/recambio|bater/);
    expect(battery?.verdict.toLowerCase()).not.toMatch(/gráficos integrados|gpu dedicada/);
  });
});
