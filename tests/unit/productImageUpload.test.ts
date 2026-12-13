import { describe, expect, it } from "vitest";
import { isMissingProductPhoto } from "@/lib/productImages";
import {
  isSafeUploadFilename,
  publicUploadPath,
  sanitizeUploadStem,
  sniffImageKind,
  stripImageQuery,
  uniqueUploadStem,
} from "@/lib/productImageUpload";

describe("isMissingProductPhoto", () => {
  it("treats empty, placeholder and type stand-ins as missing", () => {
    expect(isMissingProductPhoto("")).toBe(true);
    expect(isMissingProductPhoto("   ")).toBe(true);
    expect(isMissingProductPhoto(null)).toBe(true);
    expect(isMissingProductPhoto("/products/foto-no-encontrada.jpg")).toBe(true);
    expect(
      isMissingProductPhoto("/products/foto-no-encontrada.jpg?v=1")
    ).toBe(true);
    expect(isMissingProductPhoto("/products/types/laptop.jpg")).toBe(true);
    expect(isMissingProductPhoto("/products/placeholder.jpg")).toBe(true);
    expect(isMissingProductPhoto("/products/lenovo-thinkpad-t14.jpg")).toBe(
      false
    );
    expect(
      isMissingProductPhoto("/products/uploads/lenovo-thinkpad-t14.jpg")
    ).toBe(false);
  });
});

describe("sniffImageKind", () => {
  it("detects jpeg png webp magic bytes", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const txt = new Uint8Array([0x00, 0x01, 0x02, 0x03, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(sniffImageKind(jpeg)).toBe("jpeg");
    expect(sniffImageKind(png)).toBe("png");
    expect(sniffImageKind(webp)).toBe("webp");
    expect(sniffImageKind(txt)).toBe(null);
    expect(sniffImageKind(new Uint8Array([0xff, 0xd8]))).toBe(null);
  });

  it("detects HEIF/HEIC ftyp brands", () => {
    const heic = new Uint8Array(12);
    heic.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
    expect(sniffImageKind(heic)).toBe("heif");
  });
});

describe("sanitizeUploadStem", () => {
  it("slugifies and avoids reserved names", () => {
    expect(sanitizeUploadStem("ThinkPad T14 Gen 5")).toBe("thinkpad-t14-gen-5");
    expect(sanitizeUploadStem("foto-no-encontrada")).toBe(
      "sku-foto-no-encontrada"
    );
    expect(isSafeUploadFilename("thinkpad-t14.jpg")).toBe(true);
    expect(isSafeUploadFilename("thinkpad-t14-gmfq3k-1.jpg")).toBe(true);
    expect(isSafeUploadFilename("../etc/passwd.jpg")).toBe(false);
    expect(isSafeUploadFilename("foto.png")).toBe(false);
    const unique = uniqueUploadStem("ThinkPad T14");
    expect(isSafeUploadFilename(`${unique}.jpg`)).toBe(true);
    expect(unique).not.toBe(sanitizeUploadStem("ThinkPad T14"));
    expect(stripImageQuery("/products/uploads/foo.jpg?v=123")).toBe(
      "/products/uploads/foo.jpg"
    );
    expect(publicUploadPath(unique)).toBe(`/products/uploads/${unique}.jpg`);
  });
});
