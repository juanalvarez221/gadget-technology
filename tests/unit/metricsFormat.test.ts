import { describe, expect, it } from "vitest";
import {
  formatDeltaPct,
  formatDwell,
  humanizeSlug,
  labelForStorePath,
  pctChange,
} from "@/lib/dashboard/metricsFormat";

describe("metricsFormat", () => {
  it("formats dwell in seconds and minutes", () => {
    expect(formatDwell(0)).toBe("0 s");
    expect(formatDwell(1500)).toBe("2 s");
    expect(formatDwell(120_000)).toBe("2 min");
    expect(formatDwell(150_000)).toBe("2 min 30 s");
  });

  it("labels store paths without mixing product fichas", () => {
    expect(labelForStorePath("/")).toBe("Inicio");
    expect(labelForStorePath("/catalog/teclados")).toBe("Vitrina · teclados");
    expect(labelForStorePath("/advisor")).toBe("Inspector");
    expect(labelForStorePath("/product/foo")).toBe("Ficha de producto");
  });

  it("computes objective percent change", () => {
    expect(pctChange(12, 8)).toBe(50);
    expect(pctChange(8, 8)).toBe(0);
    expect(pctChange(5, 0)).toBe(100);
    expect(pctChange(0, 0)).toBe(null);
    expect(formatDeltaPct(25)).toBe("+25%");
    expect(formatDeltaPct(-10)).toBe("-10%");
    expect(humanizeSlug("mouse-logitech-g203")).toBe("mouse logitech g203");
  });
});
