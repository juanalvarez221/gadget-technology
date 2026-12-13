import { describe, expect, it } from "vitest";
import { adviseAsInspector, extractBudget } from "@/lib/inspectorEngine";
import { extractBudgetRange } from "@/lib/inspectorBudget";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
import { getProductBySlug, products } from "@/data/products";
import { categories } from "@/data/categories";
import { catalogAls } from "@/lib/catalog/runtime";
import { fixtureBudgetQuery } from "@/test/fixtures/conversations";

describe("inspectorEngine (deterministic)", () => {
  it("extracts budgets in millions and plain COP", () => {
    expect(extractBudget("tope de 5 millones")).toBe(5_000_000);
    expect(extractBudget("menos de 2500000 pesos")).toBe(2_500_000);
  });

  it("returns a greet reply without product hallucination", () => {
    const reply = adviseAsInspector("hola");
    expect(reply.content.length).toBeGreaterThan(10);
  });

  it("answers a budget query with only valid catalog slugs", () => {
    const allowed = validProductSlugs();
    const reply = adviseAsInspector(fixtureBudgetQuery);
    expect(reply.content.length).toBeGreaterThan(0);
    for (const id of reply.productIds ?? []) {
      expect(allowed.has(id)).toBe(true);
    }
  });

  it("extracts a COP range instead of taking only the first million", () => {
    const range = extractBudgetRange("entre 2 millones y 4 millones");
    expect(range).toEqual({ min: 2_000_000, max: 4_000_000 });
    expect(extractBudget("entre 2 millones y 4 millones")).toBe(4_000_000);
  });

  it("does not recommend batteries as laptops", () => {
    const reply = adviseAsInspector(
      "busco un portátil para mi local entre 2 millones y 4 millones",
      { recentUserTexts: ["busco un portatil para mi local de sexshop"] }
    );
    const ids = reply.productIds ?? [];
    expect(ids.some((id) => id.startsWith("bateria"))).toBe(false);
    for (const id of ids) {
      const product = getProductBySlug(id);
      expect(product).toBeTruthy();
      expect(isCompleteLaptop(product!)).toBe(true);
      expect(product!.name.toLowerCase()).not.toMatch(/bater[ií]a|cargador/);
    }
  });

  it("answers WhatsApp with a wa.me link that carries context", () => {
    const reply = adviseAsInspector("cuál es su WhatsApp", {
      recentUserTexts: [
        "busco un portatil para mi local",
        "entre 2 millones y 4 millones",
      ],
    });
    expect(reply.content).toMatch(/wa\.me\//);
    expect(reply.content.toLowerCase()).toMatch(/whatsapp/);
  });

  it("answers the physical store with CC Monterrey Local 247", () => {
    const reply = adviseAsInspector("tienen punto físico?");
    expect(reply.content).toMatch(/Monterrey/i);
    expect(reply.content).toMatch(/247/);
    expect(reply.content).toMatch(/Medell/i);
  });

  it("named product stays sellable in storefront copy even with warehouse 0", () => {
    const oosSlugs = new Set(
      products
        .filter((p) => /c920/i.test(p.slug) || /c920/i.test(p.name))
        .map((p) => p.slug)
    );
    expect(oosSlugs.size).toBeGreaterThan(0);
    const snapshot = {
      products: products.map((p) =>
        oosSlugs.has(p.slug) ? { ...p, onHand: 0, supplierOrderable: false } : p
      ),
      categories,
    };
    const reply = catalogAls.run(snapshot, () =>
      adviseAsInspector("tienen el C920?")
    );
    expect(reply.content.toLowerCase()).not.toMatch(/agotado|sin stock|sin existencias/);
    expect(reply.content.toLowerCase()).toMatch(/c920|cámara|camara|webcam/i);
  });

  it("scenario B: vague compare without thread products asks for clarification", () => {
    const reply = adviseAsInspector("¿Cuál es mejor?");
    expect(reply.content.toLowerCase()).toMatch(/par|dos productos|primera y la segunda/);
    expect(reply.productIds ?? []).toHaveLength(0);
  });

  it("scenario B: vague compare with prior products contrasts the thread pair", () => {
    const reply = adviseAsInspector("¿Cuál es mejor?", {
      lastProductIds: ["camara-logitech-c920m", "camara-brio-4k"],
      recentUserTexts: ["busco webcam para reuniones de oficina"],
    });
    expect(reply.productIds ?? []).toEqual(
      expect.arrayContaining(["camara-logitech-c920m", "camara-brio-4k"])
    );
    expect(reply.content.toLowerCase()).toMatch(/c920|brio|contras|compar|punto/);
  });

  it("handles COMPLEMENT against a thread anchor with a known use case", () => {
    const reply = adviseAsInspector("qué va bien con eso para reuniones", {
      lastProductIds: ["camara-logitech-c920m"],
      recentUserTexts: ["webcam para reuniones de oficina"],
    });
    expect(reply.content.length).toBeGreaterThan(20);
    expect(reply.productIds ?? []).toContain("camara-logitech-c920m");
  });

  it("recommends the Janus monitor charger instead of dumping pads", () => {
    const reply = adviseAsInspector(
      "hola busco Cargador para monitor Janus, 12V / 2.5ª"
    );
    const ids = reply.productIds ?? [];
    expect(ids).toContain("cargador-monitor-janus-original");
    expect(ids.some((id) => /pad|mouse/i.test(id))).toBe(false);
    const lower = reply.content.toLowerCase();
    expect(lower).toMatch(/cargador/);
    expect(lower).not.toMatch(/pad mouse|gaming, oficina|buscás accesorios/);
  });

  it("says the spare is unavailable when nothing electrically compatible exists", () => {
    const reply = adviseAsInspector(
      "busco Cargador para monitor Philips, 24V / 3A"
    );
    expect(reply.productIds ?? []).toEqual([]);
    const lower = reply.content.toLowerCase();
    expect(lower).toMatch(/ahora mismo no tenemos/);
    expect(lower).not.toMatch(/pad mouse|gaming, oficina|4 opciones/);
  });
});
