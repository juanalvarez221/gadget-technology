import { describe, expect, it } from "vitest";
import {
  buildCardAwareAdvice,
  polishAdvisorContent,
} from "@/modules/inspector/voice";

describe("inspector voice", () => {
  it("strips robotic openers and cold fillers", () => {
    const raw =
      "Interpreté tu consulta sobre el catálogo. Procedo a recomendar un monitor. Luego afinamos.";
    const polished = polishAdvisorContent(raw);
    expect(polished.toLowerCase()).not.toMatch(/interpret/);
    expect(polished.toLowerCase()).not.toMatch(/procedo a/);
    expect(polished).toMatch(/monitor/i);
  });

  it("gives air between ideas for digestible bubbles", () => {
    const advice = buildCardAwareAdvice({
      mirror: "Ok: monitor panorámico para programar, sin tope fijo.",
      whyPrimary: "Priorizo tamaño y claridad del panel, no RAM del PC.",
      altTradeoff: "Alternativa: la segunda si querés gastar menos.",
      closing: "Abrí la ficha de la principal.",
    });
    const parts = advice.split(/\n\n+/);
    expect(parts.length).toBeGreaterThanOrEqual(3);
    expect(advice).toMatch(/^Ok:/);
    expect(advice).toMatch(/Alternativa:/);
  });
});
