import { describe, expect, it } from "vitest";
import { polishCustomerCopy, polishProductName, polishVerdict } from "@/lib/catalog/polishProductName";
import {
  assignUniqueProductImages,
  extractGtins,
  PHOTO_NOT_FOUND,
  pickProductImage,
} from "@/lib/catalog/productVisualType";

describe("polishProductName", () => {
  it("fixes inventory typos without inventing a model", () => {
    expect(polishProductName("ADAPTADOR BLUETHOO 5.0")).toMatch(/Bluetooth/i);
    expect(polishProductName("PORTATIL THINPAD E14")).toMatch(/ThinkPad/i);
    expect(polishProductName("CARAGDOR HP")).toMatch(/Cargador/i);
    expect(polishProductName("CAHSIS ATX RGB")).toMatch(/Chasis/i);
  });

  it("strips supplier language from customer copy", () => {
    const text =
      "Mouse Logitech. Hay unidades en bodega: despacho nacional sin esperar proveedor.";
    expect(polishCustomerCopy(text).toLowerCase()).not.toMatch(/bodega|proveedor|hoy no/);
    expect(polishVerdict("Mouse Logitech. Hoy no")).toMatch(/Envío a todo el país/i);
    expect(polishProductName("PORTATILHP VICTUS")).toMatch(/Portátil HP/i);
    expect(polishProductName("USB BLUETOHH 5.0")).toMatch(/Bluetooth/i);
  });
});

describe("unique product images", () => {
  const files = [
    "logitech-g305.jpg",
    "mouse-g305-logitech.jpg",
    "gtin/192876826928.jpg",
    "types/mouse.jpg",
    "foto-no-encontrada.jpg",
  ];

  it("does not share a packshot across two SKUs", () => {
    const assigned = assignUniqueProductImages(
      [
        {
          slug: "mouse-g305-a",
          name: "MOUSE G305 LOGITECH",
          brand: "Logitech",
          category: "mouses",
          onHand: 4,
        },
        {
          slug: "mouse-g305-b",
          name: "MOUSE G305 LOGITECH NEGRO",
          brand: "Logitech",
          category: "mouses",
          onHand: 0,
        },
      ],
      files
    );
    const a = assigned.bySlug.get("mouse-g305-a");
    const b = assigned.bySlug.get("mouse-g305-b");
    expect(a).toBe("/products/mouse-g305-logitech.jpg");
    expect(b).toBe(PHOTO_NOT_FOUND);
  });

  it("prefers a confirmed GTIN file", () => {
    expect(
      pickProductImage(
        {
          slug: "board-a520m",
          name: "BOARD A520M",
          brand: "Asus",
          category: "componentes",
          sku: "192876826928",
        },
        files
      )
    ).toBe("/products/gtin/192876826928.jpg");
  });

  it("pads 11-digit UPCs so Icecat/UPCItemDB can match", () => {
    expect(extractGtins({ sku: "97855102355" })).toEqual(
      expect.arrayContaining(["97855102355", "097855102355", "0097855102355"])
    );
  });

  it("uses the placeholder when the model is not confirmed", () => {
    expect(
      pickProductImage(
        {
          slug: "cable-generico",
          name: "CABLE USB GENERICO 1M",
          brand: "Gadget",
          category: "accesorios",
        },
        files
      )
    ).toBe(PHOTO_NOT_FOUND);
  });
});
