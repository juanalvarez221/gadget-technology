import { describe, expect, it } from "vitest";
import {
  assessDiscovery,
  detectCategoryHint,
  hasNeedSignal,
} from "@/modules/inspector/discovery";
import { gatherToolsForQuery } from "@/modules/inspector/tools";

describe("inspector discovery", () => {
  it("keeps catalog closed when only category is known", () => {
    const d = assessDiscovery("busco un portatil");
    expect(d.phase).toBe("discover");
    expect(d.allowProducts).toBe(false);
    expect(detectCategoryHint("busco un portatil")).toBe("portatiles");
  });

  it("does not treat a laptop battery as the portátiles category", () => {
    expect(detectCategoryHint("necesito una bateria de portatil thinkpad")).toBe(
      "accesorios"
    );
  });

  it("asks budget after use is clear on high-consideration categories", () => {
    const d = assessDiscovery(
      "necesito un portatil para trabajar con excel y zoom"
    );
    expect(d.hasNeed).toBe(true);
    expect(d.phase).toBe("budget");
    expect(d.allowProducts).toBe(false);
  });

  it("opens catalog when use and budget are present", () => {
    const d = assessDiscovery(
      "portatil para edicion de video en premiere, tope 7 millones"
    );
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
    expect(d.hasBudget).toBe(true);
  });

  it("allows low-friction categories after use without budget", () => {
    const d = assessDiscovery("necesito una webcam para reuniones de zoom");
    expect(hasNeedSignal("necesito una webcam para reuniones de zoom")).toBe(
      true
    );
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
  });

  it("does not inject products into the tool bundle during discover", () => {
    const bundle = gatherToolsForQuery("busco un portatil", [], {
      conversationBlob: "busco un portatil",
    });
    expect(bundle.discovery.allowProducts).toBe(false);
    expect(bundle.products).toHaveLength(0);
  });
});
