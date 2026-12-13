import { describe, expect, it } from "vitest";
import {
  extractAmps,
  extractVolts,
  productsFittingQuery,
  requestedSpareKind,
} from "@/lib/inspectorCatalogFit";

const janusQuery = "hola busco Cargador para monitor Janus, 12V / 2.5ª";

describe("inspectorCatalogFit", () => {
  it("parses electrical specs and ignores Intel 12VA in a laptop name", () => {
    expect(extractVolts(janusQuery)).toBe(12);
    expect(extractAmps(janusQuery)).toBe(2.5);
    expect(extractVolts("Portátil x I5 12VA 14 SSD")).toBeNull();
    expect(requestedSpareKind(janusQuery)).toBe("charger");
  });

  it("does not treat a mouse pad or a 19V laptop charger as a 12V monitor PSU", () => {
    const pool = [
      {
        name: "Pad Mouse Gamer de Gadget",
        brand: "Gadget",
        category: "accesorios",
      },
      {
        name: "Cargador Jyr Asus 19V 1.75A",
        brand: "Jyr",
        category: "accesorios",
        specsHighlight: ["19V", "1.75A"],
      },
      {
        name: "Cargador monitor 12V 2.5A",
        brand: "Genérico",
        category: "accesorios",
        specsHighlight: ["12V", "2.5A"],
      },
    ];
    const fitted = productsFittingQuery(pool, janusQuery);
    expect(fitted.map((p) => p.name)).toEqual(["Cargador monitor 12V 2.5A"]);
  });

  it("returns nothing when no electrically compatible charger exists", () => {
    const pool = [
      {
        name: "Pad Mouse Gamer de Gadget",
        brand: "Gadget",
        category: "accesorios",
      },
      {
        name: "Cargador Dell 19.5V 3.34A",
        brand: "Dell",
        category: "accesorios",
      },
    ];
    expect(productsFittingQuery(pool, janusQuery)).toEqual([]);
  });
});
