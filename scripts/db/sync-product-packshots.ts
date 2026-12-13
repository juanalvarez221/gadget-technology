/**
 * Asigna packshots por tipo visual + modelo.
 * Uso: npx tsx scripts/db/sync-product-packshots.ts
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  inferVisualType,
  assignUniqueProductImages,
  PHOTO_NOT_FOUND,
  VISUAL_TYPE_FILE,
  type VisualType,
} from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");
const typesDir = path.join(productsDir, "types");
const UA = "GadgetTechnologyCatalog/1.0 (storefront packshots)";

/** Wikimedia Commons files (packshots de estudio / fondo claro). */
const WIKI_FILES: Record<string, string[]> = {
  charger: [
    "Notebook-Computer-AC-Adapter.jpg",
    "Lenovo 65W 20V AC adapter (FRU 42T5283) for ThinkPad laptops.jpg",
  ],
  "ram-sodimm": [
    "DDR 4 RAM SO-DIMM 8GB by Samsung-top front PNr°0838.jpg",
    "Sodimm-ram-ddr.jpg",
  ],
  "ram-dimm": [
    "16 GiB-DDR4-RAM-Riegel RAM019FIX Small Crop 90 PCNT.png",
    "DDR4-3200 16GB.jpg",
  ],
  "ssd-m2": ["Samsung 980 PRO PCIe 4.0 NVMe SSD 1TB-top PNr°0915.jpg"],
  "ssd-sata": ["SAMSUNG SATA SSD 870 QVO 2TB FRONT.jpg"],
  hdd: ["3.5 inch hard disk drive, side view.jpg", "Hard disk drive.jpg"],
  chassis: ["ATX computer case.jpg", "Fractal Design Focus G.jpg"],
  "desktop-pc": ["ATX computer case.jpg", "Computer case - Full Tower.jpg"],
  psu: ["ATX Computer power supply unit.jpg", "Power Supply ATX-450PNF.jpg"],
  motherboard: [
    "2023 Płyta główna Asus ROG STRIX Z690-A GAMING WIFI.jpg",
    "ATX-Motherboard.jpg",
  ],
  gpu: [
    "Gigabyte GeForce RTX 3090 Eagle OC 24G, 24576 MiB GDDR6X Front 20201114 DSC5880.jpg",
  ],
  cpu: ["AMD Ryzen 5 3600.jpg", "Intel Core i7-12700K.jpg"],
  "cable-ethernet": [
    "Category 6 cable.jpg",
    "Cat 5e ethernet cable.jpg",
    "Ethernet cable.jpg",
  ],
  "cable-hdmi": ["HDMI cable.jpg", "HDMI-Connector.jpg"],
  "cable-displayport": ["DisplayPort cable.jpg", "DisplayPort connector.jpg"],
  "cable-usb": ["USB cable.jpg", "USB-Connector-Standard.jpg"],
  "adapter-rj45": [
    "USB 3.0 to Gigabit Ethernet Adapter.jpg",
    "USB Ethernet adapter.jpg",
  ],
  "adapter-wifi": ["USB Wi-Fi adapter.jpg", "USB wireless network adapter.jpg"],
  "adapter-bt": ["USB Bluetooth adapter.jpg", "Bluetooth USB adapter.jpg"],
  "adapter-video": ["HDMI to VGA adapter.jpg", "DVI-to-VGA-Adapter.jpg"],
  enclosure: ["USB hard drive.jpg", "External 2.5 inch hard disk enclosure.jpg"],
  mouse: ["Computer mouse.jpg", "Optical computer mouse.jpg"],
  keyboard: ["Computer keyboard.jpg", "Black computer keyboard.jpg"],
  "combo-km": ["Keyboard and mouse.jpg", "Wireless keyboard and mouse.jpg"],
  headset: ["Gaming headset.jpg", "Headphones.jpg"],
  speaker: ["Computer speakers.jpg", "Logitech USB speakers.jpg"],
  webcam: ["Webcam.jpg", "USB webcam.jpg"],
  printer: ["Inkjet printer.jpg", "Epson inkjet printer.jpg"],
  software: ["Compact Disc-1.jpg", "Software CD.jpg"],
  "power-strip": ["Power strip.jpg", "Belkin-Surge-Protector.jpg"],
  "stand-laptop": ["Laptop stand.jpg", "Aluminum laptop stand.jpg"],
  "stand-monitor": ["Monitor arm.jpg", "Dual monitor stand.jpg"],
  "thermal-paste": ["Thermal paste.jpg", "Arctic MX-4.jpg"],
  "network-switch": ["Network switch.jpg", "Ethernet switch 8 port.jpg"],
  accessory: ["USB hub.jpg", "USB-Hub.jpg"],
  aio: ["HP All-in-One PC.jpg", "All-in-one computer.jpg"],
  laptop: ["Laptop computer.jpg", "Notebook computer.jpg"],
  tablet: ["Tablet computer.jpg"],
  monitor: ["LCD computer monitor.jpg", "Computer monitor.jpg"],
  "cooler-fan": ["Computer case fan.jpg", "120mm computer fan.jpg"],
  "cooling-pad": ["Laptop cooling pad.jpg"],
  battery: ["Laptop battery.jpg", "Lithium-ion laptop battery.jpg"],
};

const LOCAL_COPIES: Partial<Record<VisualType, string>> = {
  laptop: "lenovo-ideapad-3-15.jpg",
  tablet: "samsung-galaxy-tab-a9-plus.jpg",
  monitor: "lg-24mr400.jpg",
  webcam: "logitech-c270.jpg",
  headset: "logitech-g332.jpg",
  gpu: "asus-dual-rtx-4070.jpg",
  motherboard: "gigabyte-b760m-ds3h.jpg",
  psu: "corsair-rm750e.jpg",
  "ssd-m2": "samsung-990-pro-1tb.jpg",
  printer: "xprinter-xp-n160ii.jpg",
};

const MODEL_DOWNLOADS: Array<{ file: string; queries: string[] }> = [
  { file: "logitech-m90.jpg", queries: ["Logitech M90 mouse"] },
  { file: "logitech-m170.jpg", queries: ["Logitech M170 mouse"] },
  { file: "logitech-m185.jpg", queries: ["Logitech M185 mouse"] },
  { file: "logitech-m196.jpg", queries: ["Logitech M196 mouse"] },
  { file: "logitech-m575.jpg", queries: ["Logitech M575 mouse"] },
  { file: "logitech-mk120.jpg", queries: ["Logitech MK120 keyboard mouse"] },
  { file: "logitech-mk220.jpg", queries: ["Logitech MK220 keyboard mouse"] },
  { file: "logitech-mk270.jpg", queries: ["Logitech MK270 keyboard mouse"] },
  { file: "kaspersky-antivirus.jpg", queries: ["Kaspersky antivirus box"] },
  { file: "xpg-defender-pro.jpg", queries: ["XPG Defender Pro case"] },
  { file: "cooler-master-nr600.jpg", queries: ["Cooler Master NR600 case"] },
];

async function wikiThumb(filename: string): Promise<string | null> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("titles", `File:${filename}`);
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime|size");
  url.searchParams.set("iiurlwidth", "1400");
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }> }
      >;
    };
  };
  const page = Object.values(data.query?.pages ?? {})[0];
  const info = page?.imageinfo?.[0];
  if (!info?.mime?.startsWith("image/")) return null;
  return info.thumburl || info.url || null;
}

async function wikiSearch(query: string): Promise<string | null> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrlimit", "6");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|mime");
  url.searchParams.set("iiurlwidth", "1400");
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string }>;
        }
      >;
    };
  };
  for (const page of Object.values(data.query?.pages ?? {})) {
    const title = page.title ?? "";
    if (/\.(svg|gif|webm)$/i.test(title)) continue;
    const info = page.imageinfo?.[0];
    if (!info?.mime?.startsWith("image/")) continue;
    const href = info.thumburl || info.url;
    if (href?.startsWith("https://upload.wikimedia.org/")) return href;
  }
  return null;
}

async function openverse(query: string): Promise<string | null> {
  const url = new URL("https://api.openverse.org/v1/images/");
  url.searchParams.set("q", `${query} product white background`);
  url.searchParams.set("page_size", "6");
  url.searchParams.set("license_type", "commercial");
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: Array<{ url?: string }> };
  return data.results?.find((r) => r.url?.startsWith("https://"))?.url ?? null;
}

async function download(url: string, destAbs: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(25_000),
      redirect: "follow",
    });
    if (!res.ok) return false;
    const type = res.headers.get("content-type") ?? "";
    if (type && !type.startsWith("image/") && !type.includes("octet-stream")) {
      return false;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 6_000) return false;
    writeFileSync(destAbs, buf);
    return true;
  } catch {
    return false;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureTypeImage(type: VisualType): Promise<boolean> {
  const rel = VISUAL_TYPE_FILE[type];
  const dest = path.join(root, "public", rel.replace(/^\//, ""));
  if (existsSync(dest) && statSync(dest).size > 6_000) {
    return true;
  }
  mkdirSync(path.dirname(dest), { recursive: true });

  const local = LOCAL_COPIES[type];
  if (local) {
    const src = path.join(productsDir, local);
    if (existsSync(src)) {
      copyFileSync(src, dest);
      return true;
    }
  }

  for (const file of WIKI_FILES[type] ?? []) {
    const href = await wikiThumb(file);
    await sleep(120);
    if (href && (await download(href, dest))) return true;
  }

  const href = (await wikiSearch(type.replace(/-/g, " "))) ?? (await openverse(type.replace(/-/g, " ")));
  await sleep(250);
  if (href && (await download(href, dest))) return true;
  return existsSync(dest);
}

async function main() {
  if (!existsSync(dumpPath)) {
    console.error("[packshots] Falta catalog-seed.json");
    process.exit(1);
  }
  mkdirSync(typesDir, { recursive: true });

  const types = Object.keys(VISUAL_TYPE_FILE) as VisualType[];
  let typeOk = 0;
  for (const type of types) {
    const ok = await ensureTypeImage(type);
    console.log(`  type ${type}: ${ok ? "OK" : "MISSING"}`);
    if (ok) typeOk += 1;
  }
  console.log(`[packshots] tipos ${typeOk}/${types.length}`);

  for (const model of MODEL_DOWNLOADS) {
    const dest = path.join(productsDir, model.file);
    if (existsSync(dest)) continue;
    let saved = false;
    for (const q of model.queries) {
      const href = (await wikiSearch(q)) ?? (await openverse(q));
      await sleep(300);
      if (href && (await download(href, dest))) {
        saved = true;
        break;
      }
    }
    console.log(`  model ${model.file}: ${saved ? "OK" : "skip"}`);
  }

  const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as {
    products: Array<{
      slug: string;
      name: string;
      brand: string;
      category: string;
      sku?: string | null;
      onHand?: number;
      image: string;
    }>;
    [key: string]: unknown;
  };

  const top = readdirSync(productsDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  const nested: string[] = [];
  for (const sub of ["types", "gtin"]) {
    const dir = path.join(productsDir, sub);
    if (!existsSync(dir)) continue;
    nested.push(
      ...readdirSync(dir)
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .map((f) => `${sub}/${f}`)
    );
  }
  const files = [...top, ...nested];

  let changed = 0;
  const byType: Record<string, number> = {};
  const assigned = assignUniqueProductImages(dump.products, files);
  for (const p of dump.products) {
    const visual = inferVisualType(p.name, p.category, p.brand);
    byType[visual] = (byType[visual] ?? 0) + 1;
    const next = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
    if (p.image !== next) {
      p.image = next;
      changed += 1;
    }
  }

  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");
  console.log("[packshots] tipos usados", byType);
  console.log(`[packshots] actualizados ${changed}/${dump.products.length} → ${dumpPath}`);
}

main().catch((err) => {
  console.error("[packshots]", err);
  process.exit(1);
});
