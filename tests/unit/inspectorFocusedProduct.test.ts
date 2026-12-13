import { describe, expect, it } from "vitest";
import { adviseAsInspector } from "@/lib/inspectorEngine";
import { assessDiscovery } from "@/modules/inspector/discovery";
import { inferConversationSlots } from "@/modules/inspector/conversationSlots";
import {
  resolveFocusedProduct,
  resolveMentionedProducts,
} from "@/modules/inspector/focusedProduct";
import { gatherToolsForQuery } from "@/modules/inspector/tools";
import { getProductBySlug } from "@/data/products";
import { routeInspectorQuery } from "@/modules/inspector/router";

const VIVOBOOK =
  "Portátil Asus Vivobook Ryzen 9-270 SSD 512GB RAM 16GB";
const VIVOBOOK_SLUG = "portatil-asus-vivobook-ryzen-9-270-ssd-512gb-ram-16gb";

const THREAD = [
  "Estoy interesado en un portátil",
  VIVOBOOK,
  VIVOBOOK,
  "No",
  "Si es, quisiera saber si se le podrá mejorar la ram y la memoria más adelante",
];

describe("Inspector focused product (transcript Vivobook)", () => {
  it("resolves the pasted Vivobook name to that SKU, not every Asus", () => {
    const hits = resolveMentionedProducts(VIVOBOOK, { limit: 6 });
    expect(hits.map((p) => p.slug)).toEqual([VIVOBOOK_SLUG]);
    expect(hits[0]?.category).toBe("portatiles");
  });

  it("does not treat the brand Asus as a catalog dump", () => {
    const hits = resolveMentionedProducts("el portátil Asus");
    expect(hits.length).toBe(0);
  });

  it("keeps the Vivobook as focus on RAM upgrade and military-cert follow-ups", () => {
    const blob = THREAD.join("\n");
    const ram = resolveFocusedProduct({
      latestUserText:
        "Si es, quisiera saber si se le podrá mejorar la ram y la memoria más adelante",
      conversationBlob: blob,
      lastProductIds: [
        "monitor-asus-22-vp229-ips-100hz-1ms-99-srgb",
        "monitor-asus-tuf-24-144hz-va-1ms-fhd",
      ],
    });
    expect(ram?.slug).toBe(VIVOBOOK_SLUG);

    const cert = resolveFocusedProduct({
      latestUserText: "Cuenta con certificacion militar?",
      conversationBlob: `${blob}\nCuenta con certificacion militar?`,
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(cert?.slug).toBe(VIVOBOOK_SLUG);

    const certAsus = resolveFocusedProduct({
      latestUserText: "Cuenta con certificacion militar el portátil Asus",
      conversationBlob: `${blob}\nCuenta con certificacion militar el portátil Asus`,
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(certAsus?.slug).toBe(VIVOBOOK_SLUG);
  });

  it("naming the Vivobook answers that laptop, never monitors", () => {
    const reply = adviseAsInspector(VIVOBOOK, {
      recentUserTexts: ["Estoy interesado en un portátil"],
    });
    expect(reply.productIds).toEqual([VIVOBOOK_SLUG]);
    expect(reply.content.toLowerCase()).toMatch(/vivobook/);
    expect(reply.content.toLowerCase()).not.toMatch(/monitor/);
  });

  it("RAM upgrade stays on the laptop and does not dump DIMMs", () => {
    const reply = adviseAsInspector(
      "Si es, quisiera saber si se le podrá mejorar la ram y la memoria más adelante",
      {
        recentUserTexts: THREAD.slice(0, 4),
        lastProductIds: [VIVOBOOK_SLUG],
      }
    );
    expect(reply.productIds).toEqual([VIVOBOOK_SLUG]);
    const lower = reply.content.toLowerCase();
    expect(lower).toMatch(/ram|ssd|ficha/);
    expect(lower).toMatch(/no me figura|no figura|no te voy a inventar/);
    expect(lower).not.toMatch(/buscás componentes|ddr3 2gb|cooler rgb/);
    for (const id of reply.productIds ?? []) {
      expect(getProductBySlug(id)?.category).toBe("portatiles");
    }
  });

  it("military certification does not ask budget or recommend monitors/RAM", () => {
    const reply = adviseAsInspector("Cuenta con certificacion militar?", {
      recentUserTexts: THREAD,
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(reply.productIds).toEqual([VIVOBOOK_SLUG]);
    const lower = reply.content.toLowerCase();
    expect(lower).toMatch(/militar|mil-std|ficha/);
    expect(lower).not.toMatch(/tope aproximado|buscás componentes|monitor asus/);
    expect(reply.content).not.toMatch(/32 GB|dos ranuras/i);
  });

  it("repeating the cert question with 'el portátil Asus' still stays on the Vivobook", () => {
    const reply = adviseAsInspector(
      "Cuenta con certificacion militar el portátil Asus",
      {
        recentUserTexts: [...THREAD, "Cuenta con certificacion militar?"],
        lastProductIds: [
          "monitor-asus-22-vp229-ips-100hz-1ms-99-srgb",
          "monitor-asus-tuf-24-144hz-va-1ms-fhd",
        ],
      }
    );
    expect(reply.productIds).toEqual([VIVOBOOK_SLUG]);
    expect(reply.content.toLowerCase()).not.toMatch(/vp229|144hz/);
  });

  it("a bare 'No' after off-topic cards returns to the named laptop", () => {
    const reply = adviseAsInspector("No", {
      recentUserTexts: ["Estoy interesado en un portátil", VIVOBOOK],
      lastProductIds: [
        "monitor-asus-22-vp229-ips-100hz-1ms-99-srgb",
        "monitor-asus-tuf-24-144hz-va-1ms-fhd",
      ],
    });
    expect(reply.productIds).toEqual([VIVOBOOK_SLUG]);
    expect(reply.content.toLowerCase()).toMatch(/vivobook|me fui de tema/);
  });

  it("discovery opens product_qa instead of budget/componentes", () => {
    const blob = THREAD.join("\n");
    const d = assessDiscovery(`${blob}\nCuenta con certificacion militar?`, {
      latestUserText: "Cuenta con certificacion militar?",
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(d.phase).toBe("product_qa");
    expect(d.lockedCategory).toBe("portatiles");
    expect(d.focusedProductSlug).toBe(VIVOBOOK_SLUG);
    expect(d.allowProducts).toBe(true);

    const slots = inferConversationSlots(blob, "Cuenta con certificacion militar?", {
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(slots.focusedProductSlug).toBe(VIVOBOOK_SLUG);
    expect(slots.isSpecQuestion).toBe(true);
    expect(slots.lockedCategory).toBe("portatiles");
  });

  it("tool bundle injects the Vivobook, not stale monitors", () => {
    const blob = `${THREAD.join("\n")}\nCuenta con certificacion militar el portátil Asus`;
    const bundle = gatherToolsForQuery(
      "Cuenta con certificacion militar el portátil Asus",
      [
        "monitor-asus-22-vp229-ips-100hz-1ms-99-srgb",
        "monitor-asus-tuf-24-144hz-va-1ms-fhd",
      ],
      {
        conversationBlob: blob,
        latestUserText: "Cuenta con certificacion militar el portátil Asus",
      }
    );
    expect(bundle.discovery.phase).toBe("product_qa");
    expect(bundle.products.map((p) => p.slug)).toContain(VIVOBOOK_SLUG);
    expect(
      bundle.products.every((p) => !/monitor/i.test(p.slug))
    ).toBe(true);
  });

  it("routes spec follow-ups to the local catalog path (no invented specs)", () => {
    const decision = routeInspectorQuery("Cuenta con certificacion militar?", {
      recentUserTexts: THREAD,
      lastProductIds: [VIVOBOOK_SLUG],
    });
    expect(decision.mode).toBe("deterministic");
    if (decision.mode === "deterministic") {
      expect(decision.reply.productIds).toEqual([VIVOBOOK_SLUG]);
      expect(decision.reply.content.toLowerCase()).not.toMatch(
        /hasta 32|dos ranuras|mil-std-810/
      );
    }
  });
});
