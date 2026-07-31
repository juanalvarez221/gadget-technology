import type { Product } from "@/data/products";

/** Small typed catalog subset for unit tests (COP integers, no Date.now). */
export const fixtureProducts: Product[] = [
  {
    slug: "fixture-laptop-gaming",
    name: "Portátil Fixture Gaming 15",
    brand: "Fixture",
    category: "portatiles",
    price: 4_500_000,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming 1080p",
    verdict: "Fixture de alto rendimiento para pruebas.",
    forWho: ["Gamers de prueba"],
    notForWho: ["Oficina básica"],
    compatibleWith: [
      {
        slug: "fixture-monitor-144",
        reason: "Hz reales para la GPU de prueba",
      },
    ],
    specsHighlight: ['15.6"', "GPU dedicada", "16GB RAM"],
    filterSpecs: {
      ramGb: 16,
      dedicatedGpu: true,
      gpuFamily: "nvidia-rtx",
      screenInches: 15.6,
      screenOled: false,
      screenHz: 144,
    },
    variant: "recommended",
    image: "/products/fixture-laptop-gaming.jpg",
  },
  {
    slug: "fixture-monitor-144",
    name: "Monitor Fixture 27 144Hz",
    brand: "Fixture",
    category: "monitores",
    price: 980_000,
    usageProfile: "gaming",
    certainty: "alto",
    certaintyProfile: "gaming 1080p",
    verdict: "Monitor de prueba con Hz claros.",
    forWho: ["Setups de prueba"],
    notForWho: ["Diseño color crítico"],
    specsHighlight: ['27"', "144Hz", "IPS"],
    filterSpecs: {
      screenInches: 27,
      screenHz: 144,
      resolution: "1920x1080",
    },
    variant: "standard",
    image: "/products/fixture-monitor-144.jpg",
  },
  {
    slug: "fixture-office-laptop",
    name: "Portátil Fixture Office 14",
    brand: "Fixture",
    category: "portatiles",
    price: 2_100_000,
    usageProfile: "office",
    certainty: "medio",
    certaintyProfile: "office / estudio",
    verdict: "Fixture liviano para oficina.",
    forWho: ["Estudio", "Home office"],
    notForWho: ["AAA gaming"],
    specsHighlight: ['14"', "iGPU", "8GB RAM"],
    filterSpecs: {
      ramGb: 8,
      dedicatedGpu: false,
      screenInches: 14,
      screenOled: false,
      screenHz: 60,
    },
    variant: "standard",
    image: "/products/fixture-office-laptop.jpg",
  },
];

export const fixtureProductBySlug = (slug: string) =>
  fixtureProducts.find((p) => p.slug === slug);
