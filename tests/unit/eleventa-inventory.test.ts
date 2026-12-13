import { describe, expect, it } from "vitest";
import { computeSellable } from "@/modules/inventory/sellableMath";
import { parseEleventaCatalogText } from "@/modules/inventory/eleventaParse";

describe("Eleventa sellable formula (3 mouse)", () => {
  it("Momento 0 — aligned", () => {
    expect(
      computeSellable({ eleventaOnHand: 3, pendingOpen: 0, reserved: 0 })
    ).toBe(3);
  });

  it("Momento 1 — web sale pending, Eleventa untouched", () => {
    expect(
      computeSellable({ eleventaOnHand: 3, pendingOpen: 1, reserved: 0 })
    ).toBe(2);
  });

  it("Momento 2 — sync still sees 3, pending keeps sellable at 2", () => {
    // Bad system would set sellable=3; we keep pending
    expect(
      computeSellable({ eleventaOnHand: 3, pendingOpen: 1, reserved: 0 })
    ).toBe(2);
  });

  it("Momento 3 — Eleventa drops to 2 and pending closes → still 2, not -2", () => {
    expect(
      computeSellable({ eleventaOnHand: 2, pendingOpen: 0, reserved: 0 })
    ).toBe(2);
  });

  it("never goes negative", () => {
    expect(
      computeSellable({ eleventaOnHand: 1, pendingOpen: 2, reserved: 1 })
    ).toBe(0);
  });
});

describe("Eleventa CSV parse", () => {
  it("parses Spanish headers", () => {
    const rows = parseEleventaCatalogText(
      "codigo,nombre,existencia,precio\nM1,Mouse G203,3,89000\n"
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      sku: "M1",
      name: "Mouse G203",
      stock: 3,
      priceCop: 89000,
      costCop: null,
    });
  });

  it("parses Eleventa Excel export (semicolon + COP locale)", () => {
    const csv = [
      "Código;Producto;P. Costo;P. Venta;P. Mayoreo;Existencia;Inv. Mínimo;Inv. Máximo;Departamento",
      "CHASIS RXE A04; CHASIS RXE A04 ATX;$150.000,00;$350.000,00;$0,00;10,00;0;0;- Sin Departamento -",
      "SSD 1 TB ADATA SATA;4711085940049;$230.000,00;$340.000,00;$0,00;1,00;0;0;- Sin Departamento -",
      "ACRILICO;ACRILICO PC;$80.000,00;$200.000,00;$0,00;0,00;0;0;- Sin Departamento -",
    ].join("\n");
    const rows = parseEleventaCatalogText(csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      sku: "CHASIS RXE A04",
      name: "CHASIS RXE A04 ATX",
      stock: 10,
      priceCop: 350000,
      costCop: 150000,
    });
    // EAN in Producto → use Código as display name
    expect(rows[1]).toMatchObject({
      sku: "SSD 1 TB ADATA SATA",
      name: "SSD 1 TB ADATA SATA",
      stock: 1,
      priceCop: 340000,
      costCop: 230000,
    });
    expect(rows[2]).toMatchObject({
      sku: "ACRILICO",
      stock: 0,
      priceCop: 200000,
      costCop: 80000,
    });
  });
});
