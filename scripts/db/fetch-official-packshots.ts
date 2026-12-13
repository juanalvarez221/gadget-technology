/**
 * Packshots oficiales por referencia: Icecat/UPC (GTIN), Bing (marca + modelo,
 * Mercado Libre y fichas oficiales). Un archivo único por SKU; si no hay match
 * fiable se deja “Foto no encontrada”.
 *
 * Uso:
 *   npx tsx scripts/db/fetch-official-packshots.ts
 *   npx tsx scripts/db/fetch-official-packshots.ts --in-stock
 *   npx tsx scripts/db/fetch-official-packshots.ts --limit=40
 *   npx tsx scripts/db/fetch-official-packshots.ts --in-stock --retry-none
 *   npx tsx scripts/db/fetch-official-packshots.ts --branded --retry-none
 *   npx tsx scripts/db/fetch-official-packshots.ts --reassign
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import {
  assignUniqueProductImages,
  extractGtins,
  inferVisualType,
  PHOTO_NOT_FOUND,
  type VisualType,
} from "../../src/lib/catalog/productVisualType";

const root = process.cwd();
const dumpPath = path.join(root, "scripts/db/catalog-seed.json");
const productsDir = path.join(root, "public/products");
const gtinDir = path.join(productsDir, "gtin");
const cachePath = path.join(root, "scripts/db/official-packshot-cache.json");
const gtinCachePath = path.join(root, "scripts/db/gtin-packshot-cache.json");
const UA = "GadgetTechnologyCatalog/1.0 (official packshots)";
const BING_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const MIN_BYTES = 4_000;
const UPC_LIMIT = 90;

const STOP = new Set([
  "EL", "LA", "LOS", "LAS", "DE", "DEL", "Y", "E", "O", "U", "CON", "PARA", "POR",
  "EN", "UN", "UNA", "THE", "AND", "FOR", "WITH", "USB", "RGB", "GB", "TB", "MB",
  "RAM", "SSD", "HDD", "NVME", "PC", "X", "MM", "CM", "MT", "MTS", "PULGADAS",
  "PULGADA", "GENERACION", "GEN", "CORE", "INTEL", "AMD", "WINDOWS", "LINUX",
  "GAMER", "GAMING", "OFICIAL", "ORIGINAL", "NUEVO", "NUEVA", "CAJA", "BULK",
  "PORTATIL", "PORTATILES", "LAPTOP", "NOTEBOOK", "MOUSE", "TECLADO", "CABLE",
  "COMBO", "KIT", "BASE", "FUNDA", "PAD", "DIADEMA", "PARLANTE", "MONITOR",
  "IMPRESORA", "CARGADOR", "ADAPTADOR", "SOPORTE", "CHASIS", "FUENTE", "BOARD",
  "PROCESADOR", "MEMORIA", "DISCO", "TARJETA", "VIDEO", "GRAFICA", "COOLER",
  "VENTILADOR", "REGULADOR", "MULTITOMA", "UPS", "ANTIVIRUS", "LICENCIA",
  "ALAMBRICO", "INALAMBRICO", "WIRELESS", "WIRED", "OPTICO", "MECANICO",
  "NEGRO", "BLANCA", "BLANCO", "AZUL", "ROJO", "ROJA", "VERDE", "GRIS", "LILA",
  "ROSA", "AMARILLO", "DORADO", "PLATEADO",
]);

const COLOR = /\b(negro|negra|blanco|blanca|azul|rojo|roja|verde|gris|lila|rosa|amarillo|dorado|plateado|violeta|morado)\b/i;

const BRAND_SITE: Record<string, string> = {
  Logitech: "logitech.com",
  HP: "hp.com",
  Dell: "dell.com",
  Lenovo: "lenovo.com",
  Asus: "asus.com",
  Acer: "acer.com",
  MSI: "msi.com",
  Samsung: "samsung.com",
  LG: "lg.com",
  Apple: "apple.com",
  Microsoft: "microsoft.com",
  Razer: "razer.com",
  Corsair: "corsair.com",
  Kingston: "kingston.com",
  Gigabyte: "gigabyte.com",
  Epson: "epson.com",
  Xiaomi: "mi.com",
  HyperX: "hyperx.com",
  Genius: "geniusnet.com",
  Targus: "targus.com",
  Kaspersky: "kaspersky.com",
  XPG: "xpg.com",
  JYR: "jyrtechnology.com.co",
  Janus: "janus.com.co",
  Onikuma: "onikuma.com",
  Antec: "antec.com",
};

const TYPE_POS: Partial<Record<VisualType, RegExp>> = {
  mouse: /\bmouse\b|\brat[oó]n\b/i,
  keyboard: /\bteclado\b|\bkeyboard\b/i,
  "combo-km": /\bcombo\b|\bteclado.{0,24}mouse|\bmk\s?\d{2,3}\b/i,
  headset: /\bdiadema\b|\bheadset\b|\bauricular|\baud[ií]fono|\bheadphone/i,
  speaker: /\bparlante\b|\bspeaker\b|\bbocina\b|\baltavoz\b|\bcabina\b|\bfenix\b/i,
  "power-strip": /\bmultitoma\b|\bregulador\b|\bups\b|\bestabilizador|\bsupresor|\bmulticontacto/i,
  monitor: /\bmonitor\b/i,
  laptop: /\bport[aá]til\b|\blaptop\b|\bnotebook\b|\bthinkpad\b|\bideapad\b|\bvictus\b/i,
  tablet: /\btablet\b|\bipad\b|\bmatepad\b/i,
  webcam: /\bwebcam\b|\bc[aá]mara/i,
  printer: /\bimpresora\b|\bprinter\b|\bt[eé]rmica|\bxprinter|\bpos\b/i,
  charger: /\bcargador\b|\bcharger\b|\badapter\b/i,
  "cooling-pad": /\brefriger|\bcooler ?pad|\bbase.{0,16}port/i,
  "stand-laptop": /\bsoporte|\bstand|\bbase.{0,16}alum/i,
  "ram-sodimm": /\bram\b|\bsodimm\b|\bmemoria/i,
  "ram-dimm": /\bram\b|\bdimm\b|\bmemoria/i,
  "ssd-m2": /\bssd\b|\bnvme\b|\bm\.?2\b/i,
  "ssd-sata": /\bssd\b|\bsata\b/i,
  gpu: /\bgtx\b|\brtx\b|\bgr[aá]fica|\bgpu\b/i,
  cpu: /\bprocesador\b|\bryzen\b|\bcore i[3579]\b|\bcpu\b/i,
  motherboard: /\bboard\b|\bmotherboard\b|\bplaca/i,
  psu: /\bfuente\b|\bpsu\b|\b80\s*plus/i,
  chassis: /\bchasis\b|\bgabinete\b|\bcase\b/i,
  aio: /\baio\b|\ball.?in.?one|\btodo en uno/i,
  enclosure: /\bcaja externa\b|\benclosure\b/i,
  software: /\bkaspersky\b|\bantivirus\b|\boffice\b|\blicencia/i,
  "cooler-fan": /\bcooler\b|\bventilador\b|\bfan\b|\bdisipador/i,
};

const TYPE_NEG: Partial<Record<VisualType, RegExp>> = {
  speaker: /\bregulador\b|\bmultitoma\b|\bups\b|\bfactura\b|\bteclado\b/i,
  mouse: /\bteclado\b|\bparlante\b|\bdiadema\b|\bmonitor\b|\bpad mouse|\bmousepad/i,
  headset: /\bparlante\b|\bmonitor\b|\bmouse\b|\bregulador\b/i,
  "power-strip": /\bparlante\b|\bdiadema\b|\bteclado\b|\bcabina\b/i,
  laptop: /\bcargador de|\badaptador ac\b|\bbase refriger|\bsodimm\b|\bmemoria ram\b/i,
  software: /\bchasis\b|\btorre\b|\bgabinete\b|\ball.?in.?one\b/i,
  monitor: /\bport[aá]til\b|\blaptop\b|\bcargador\b/i,
  keyboard: /\bmouse\b(?! pad)|\bparlante\b|\bdiadema\b|\bheadset\b|\bauricular/i,
  webcam: /\bdiadema\b|\bparlante\b/i,
  "cooler-fan": /\bwatercooling\b|\baio\b|\ball-in-one|\bth120\b|\bliquido/i,
};

const JUNK_HOST =
  /behance|pinterest|facebook|instagram|tiktok|linkedin|youtube|wikipedia|shutterstock|istockphoto|freepik|duckduckgo\.com\/y\.js/i;

const COMPETING_BRANDS = [
  "THERMALTAKE", "GAMEMAX", "CORSAIR", "NZXT", "COOLERMASTER", "COOLER MASTER",
  "LOGITECH", "RAZER", "HYPERX", "STEELSERIES", "HP", "DELL", "LENOVO", "ASUS",
  "ACER", "MSI", "SAMSUNG", "APPLE", "MICROSOFT", "KINGSTON", "ADATA", "XPG",
  "GIGABYTE", "EPSON", "XIAOMI", "JBL", "GENIUS", "TARGUS", "UNITEC", "ICONNEX",
  "JANUS", "JYR", "KASPERSKY",
];

const ML_UNSAFE = new Set<VisualType>([
  "chassis",
  "desktop-pc",
  "cooler-fan",
  "accessory",
  "cable-usb",
  "cable-hdmi",
  "cable-ethernet",
  "cable-displayport",
]);

interface SeedProduct {
  slug: string;
  sku?: string | null;
  name: string;
  brand: string;
  category: string;
  image: string;
  onHand?: number;
}

interface CacheRow {
  slug: string;
    source: "icecat" | "upcitemdb" | "bing-ml" | "bing-brand" | "bing" | "page" | "none";
  title?: string;
  imageUrl?: string;
  dest?: string;
}

interface BingHit {
  murl: string;
  title: string;
  page: string;
  md5?: string;
}

interface GtinCacheRow {
  ean: string;
  source: "icecat" | "upcitemdb" | "none";
  title?: string;
  imageUrl?: string;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function argFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function argNum(name: string, fallback: number): number {
  const raw = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!raw) return fallback;
  const n = Number(raw.slice(name.length + 3));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function argSet(name: string): Set<string> | null {
  const raw = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!raw) return null;
  const values = raw
    .slice(name.length + 3)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return values.length ? new Set(values) : null;
}

function listProductFiles(): string[] {
  if (!existsSync(productsDir)) return [];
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
  return [...top, ...nested];
}

function fileHash(abs: string): string | null {
  try {
    if (!existsSync(abs) || statSync(abs).size < MIN_BYTES) return null;
    return createHash("sha256").update(readFileSync(abs)).digest("hex");
  } catch {
    return null;
  }
}

function loadJson<T>(abs: string, fallback: T): T {
  if (!existsSync(abs)) return fallback;
  return JSON.parse(readFileSync(abs, "utf8")) as T;
}

function gtinVariants(product: SeedProduct): string[] {
  const found = new Set<string>(extractGtins(product));
  const sku = String(product.sku ?? "").replace(/\s+/g, "");
  if (/^\d{8,14}$/.test(sku)) {
    found.add(sku);
    if (sku.length === 11) {
      found.add(`0${sku}`);
      found.add(`00${sku}`);
    }
    if (sku.length === 12) found.add(`0${sku}`);
  }
  return [...found];
}

function significantTokens(product: SeedProduct): string[] {
  const blob = `${product.brand} ${product.name}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const tokens: string[] = [];
  const push = (t: string) => {
    const v = t.replace(/[^A-Z0-9-]/g, "");
    if (v.length < 2 || STOP.has(v) || tokens.includes(v)) return;
    tokens.push(v);
  };
  if (product.brand && product.brand !== "Gadget") push(product.brand);
  for (const m of blob.match(/\b[A-Z]{1,5}\d{2,5}[A-Z0-9-]*\b/g) ?? []) push(m);
  for (const m of blob.match(/\b\d{2,4}(?:UL|GN|MP|MR|HZ)?\b/g) ?? []) push(m);
  for (const m of blob.match(/\b[A-Z]{2,}\d{2,}[A-Z0-9]*\b/g) ?? []) push(m);
  const color = product.name.match(COLOR)?.[1];
  if (color) {
    const v = color
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase();
    if (!tokens.includes(v)) tokens.push(v);
  }
  for (const w of blob.split(/[^A-Z0-9]+/)) {
    if (w.length >= 4) push(w);
  }
  return tokens.slice(0, 10);
}

function searchQuery(product: SeedProduct): string {
  const brand = product.brand && product.brand !== "Gadget" ? product.brand : "";
  const name = product.name
    .replace(/\s+/g, " ")
    .replace(/[^\wÀ-ÿ.+x×/\- ]+/g, " ")
    .trim()
    .slice(0, 90);
  return `${brand} ${name}`.trim();
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function modelKeys(product: SeedProduct): string[] {
  return significantTokens(product).filter((t) => /\d/.test(t) && t.length >= 3);
}

function typeOk(product: SeedProduct, hay: string, onBrandSite = false): boolean {
  const visual = inferVisualType(product.name, product.category, product.brand);
  const neg = TYPE_NEG[visual];
  if (neg?.test(hay)) return false;
  const pos = TYPE_POS[visual];
  if (pos && !pos.test(hay) && !onBrandSite) return false;
  return true;
}

function scoreText(product: SeedProduct, title: string, page: string, imageUrl: string): number {
  const hay = fold(`${title} ${page} ${imageUrl}`);
  const site = product.brand ? BRAND_SITE[product.brand] : undefined;
  const onBrandSite = Boolean(site && page.toLowerCase().includes(site));
  if (JUNK_HOST.test(`${page} ${imageUrl}`)) return 0;
  if (/\.(svg|gif)(\?|$)/i.test(imageUrl)) return 0;
  if (/logo|favicon|sprite|banner|placeholder|whatsapp-image|family\b|spec sheet|infographic/i.test(`${imageUrl} ${title}`)) return 0;
  if (!typeOk(product, hay, onBrandSite)) return 0;
  const brand = product.brand && product.brand !== "Gadget" ? fold(product.brand) : null;
  const brandAliases: Record<string, string[]> = {
    JYR: ["JYR", "J&R", "JYRTECHNOLOGY"],
    Iconnex: ["ICONNEX", "ICONEX"],
    Unitec: ["UNITEC"],
    Janus: ["JANUS"],
  };
  const needles = brand
    ? [brand, ...(brandAliases[product.brand] ?? [])]
    : [];
  if (needles.length && !needles.some((n) => hay.includes(n)) && !(site && page.toLowerCase().includes(site))) {
    return 0;
  }
  const own = new Set(needles);
  if (product.brand && product.brand !== "Gadget") own.add(fold(product.brand));
  for (const other of COMPETING_BRANDS) {
    if (own.has(other)) continue;
    const re = new RegExp(`\\b${other.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}\\b`);
    if (re.test(hay)) return 0;
  }
  const hayCompact = hay.replace(/[^A-Z0-9]+/g, "");
  const models = modelKeys(product);
  const modelHits = models.filter((t) => {
    const compact = t.replace(/[^A-Z0-9]+/g, "");
    return hay.includes(t) || (compact.length >= 3 && hayCompact.includes(compact));
  }).length;
  if (models.length > 0 && modelHits === 0) return 0;
  const tokens = significantTokens(product);
  const hits = tokens.filter((t) => {
    const compact = t.replace(/[^A-Z0-9]+/g, "");
    return hay.includes(t) || (compact.length >= 3 && hayCompact.includes(compact));
  }).length;
  if (hits === 0) return 0;
  let score = hits * 10 + modelHits * 24;
  if (/mercadolibre|mlstatic/i.test(`${page} ${imageUrl}`)) score += 8;
  if (site && page.includes(site)) score += 20;
  return score;
}

function scoreHit(product: SeedProduct, hit: BingHit, requiredHost?: string): number {
  if (requiredHost) {
    const blob = `${hit.page} ${hit.murl}`.toLowerCase();
    const host = requiredHost.toLowerCase();
    if (!blob.includes(host) && !(host.includes("mercadolibre") && blob.includes("mlstatic.com"))) {
      return 0;
    }
  }
  return scoreText(product, hit.title, hit.page, hit.murl);
}

function shouldSearchRemote(product: SeedProduct): boolean {
  const visual = inferVisualType(product.name, product.category, product.brand);
  if (visual === "desktop-pc") return false;
  if (product.brand && product.brand !== "Gadget") return true;
  if (gtinVariants(product).length > 0) return true;
  return modelKeys(product).length > 0;
}

function enlargeUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.includes("walmartimages.com")) {
      u.searchParams.set("odnHeight", "1000");
      u.searchParams.set("odnWidth", "1000");
      u.searchParams.set("odnBg", "ffffff");
      return u.toString();
    }
    if (u.hostname.includes("mlstatic.com")) {
      return url.replace(/-I\.jpg/i, "-O.jpg").replace(/-S\.jpg/i, "-O.jpg");
    }
  } catch {
    return url;
  }
  return url;
}

function sniffExt(buf: Buffer, contentType: string): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "png";
  }
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  if (contentType.includes("jpeg") || contentType.includes("jpg")) return "jpg";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  return null;
}

async function download(url: string): Promise<{ buf: Buffer; ext: "jpg" | "png" | "webp" } | null> {
  try {
    const res = await fetch(enlargeUrl(url), {
      headers: { "User-Agent": UA, Accept: "image/*,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("html") || type.includes("svg") || type.includes("javascript")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < MIN_BYTES) return null;
    const ext = sniffExt(buf, type);
    if (!ext) return null;
    return { buf, ext };
  } catch {
    return null;
  }
}

async function lookupIcecat(ean: string): Promise<{ title?: string; imageUrl?: string } | null> {
  try {
    const url = `https://live.icecat.biz/api/?UserName=openIcecat-live&Language=en&GTIN=${ean}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: {
        GeneralInfo?: { Title?: string };
        Image?: { HighPic?: string; Pic500x500?: string };
        Gallery?: Array<{ Pic?: string; IsMain?: string }>;
      };
    };
    const imageUrl =
      data.data?.Image?.HighPic ||
      data.data?.Gallery?.find((g) => g.IsMain === "Y")?.Pic ||
      data.data?.Gallery?.[0]?.Pic ||
      data.data?.Image?.Pic500x500;
    if (!imageUrl?.startsWith("https://images.icecat.biz/")) return null;
    return { title: data.data?.GeneralInfo?.Title, imageUrl };
  } catch {
    return null;
  }
}

async function lookupUpcitemdb(ean: string): Promise<{ title?: string; imageUrl?: string } | null> {
  try {
    const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${ean}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      items?: Array<{ title?: string; images?: string[] }>;
    };
    const item = data.items?.[0];
    const imageUrl = item?.images?.find((u) => /^https?:\/\//.test(u));
    if (!imageUrl) return null;
    return { title: item?.title, imageUrl: imageUrl.replace(/^http:\/\//, "https://") };
  } catch {
    return null;
  }
}

function parseBingHits(html: string): BingHit[] {
  const decoded = html.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const hits: BingHit[] = [];
  const seen = new Set<string>();
  const re = /"murl":"(https?:[^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(decoded))) {
    const start = Math.max(0, m.index - 400);
    const ctx = decoded.slice(start, m.index + 500);
    const murl = m[1];
    if (seen.has(murl) || !/^https?:\/\//.test(murl)) continue;
    seen.add(murl);
    hits.push({
      murl,
      title: ctx.match(/"t":"([^"]{0,180})"/)?.[1] ?? "",
      page: ctx.match(/"purl":"(https?:[^"]+)"/)?.[1] ?? "",
      md5: ctx.match(/"md5":"([a-f0-9]+)"/i)?.[1],
    });
  }
  return hits;
}

async function searchBing(query: string): Promise<BingHit[]> {
  try {
    const url = `https://www.bing.com/images/async?q=${encodeURIComponent(query)}&first=0&count=18&mmasync=1`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": BING_UA,
        Accept: "*/*",
        "Accept-Language": "es-CO,es;q=0.9,en;q=0.8",
        Referer: `https://www.bing.com/images/search?q=${encodeURIComponent(query)}`,
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return [];
    return parseBingHits(await res.text());
  } catch {
    return [];
  }
}

async function searchDuckDuckGoPages(query: string): Promise<string[]> {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": BING_UA, Accept: "text/html" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const links: string[] = [];
    const re = /uddg=([^&"]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) {
      try {
        const href = decodeURIComponent(m[1]);
        if (!href.startsWith("https://")) continue;
        if (JUNK_HOST.test(href)) continue;
        if (/\.(pdf|mp4|zip)(\?|$)/i.test(href)) continue;
        if (href.includes("mercadolibre.") || href.includes("listado.mercadolibre")) continue;
        links.push(href.split("#")[0]);
      } catch {
        /* ignore */
      }
    }
    return [...new Set(links)].slice(0, 4);
  } catch {
    return [];
  }
}

async function extractOgImage(pageUrl: string): Promise<{ imageUrl?: string; title?: string } | null> {
  try {
    const res = await fetch(pageUrl, {
      headers: {
        "User-Agent": BING_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-CO,es;q=0.9,en;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (html.includes("suspicious-traffic-frontend")) return null;
    const title = html.match(/<title>([^<]{0,180})/i)?.[1]?.replace(/\s+/g, " ").trim();
    const og =
      html.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i)?.[1] ||
      html.match(/content=["']([^"']+)["']\s+property=["']og:image["']/i)?.[1] ||
      html.match(/property=["']og:image:url["']\s+content=["']([^"']+)["']/i)?.[1];
    if (!og) return { title };
    const imageUrl = og.replace(/^http:\/\//, "https://");
    if (!imageUrl.startsWith("https://")) return { title };
    return { title, imageUrl };
  } catch {
    return null;
  }
}

const SKIP_PHOTO_SLUGS = new Set([
  "flete-flete",
  "porcentaje-de-adi",
  "servicio-tecnico",
  "programas",
  "uno-a-uno",
  "restante-de-monitor",
  "kit-disipadores-lc-120-con-rgb-controladora",
  "licencia-janus-kaspersky-1-pc-12-meses",
  "mo-nitor-hp-x",
  "monitor-49-240hz-0-33-ms",
  "chasis-xpg-starker-negro",
  "combo-de-teclado-y-mouse-mk-295-silent-wireless",
  "microfono-gamer-m930",
  "tarjeta-de-video-rtx-5060-8gb-2",
  "portatil-core-i5-13th-ssd-512gb-ram-16gb-2",
  "todo-en-uno-core-i7-13th-ssd-512gb-ram-16gb",
  "todo-en-uno-24core-i5-12th-ssd-512gb-ram-16gb",
  "todo-en-uno-corporativo-core-i7-9th-ssd-512gb-ram-16gb",
  "diadema-gamer-logitech-g321",
  "portatil-sorface-ssd-512gb-ram-16gb-tactil-oled",
  "teclado-gamer-f68-pro-white",
]);

const SKIP_PHOTO_NAME =
  /^(flete|servicio tecnico|programas|porcentaje de adi|uno a uno|restante de monitor)\b/i;

function isBuiltPcSku(product: SeedProduct): boolean {
  const h = fold(`${product.name} ${product.slug}`);
  const cpu = /\b(RYZEN|CORE I[3579]|INTEL|CPU)\b/.test(h);
  const storage = /\b(SSD|HDD|NVME)\b/.test(h);
  const ram = /\bRAM\b/.test(h);
  const board = /\bBOARD\b/.test(h);
  return Boolean((cpu && storage && ram) || (cpu && board && (storage || ram)));
}

function isNonCatalogProduct(product: SeedProduct): boolean {
  if (SKIP_PHOTO_SLUGS.has(product.slug)) return true;
  if (isBuiltPcSku(product)) return true;
  return SKIP_PHOTO_NAME.test(product.name.trim());
}

function normalizeImageKey(rel: string): string {
  return rel.replace(/^\/products\//, "").replace(/\\/g, "/").toLowerCase();
}

function isOfficialImage(rel: string | undefined): boolean {
  if (!rel) return false;
  return rel !== PHOTO_NOT_FOUND && !rel.includes("types/");
}

function existingSlugFile(slug: string): string | null {
  for (const ext of ["jpg", "jpeg", "png", "webp"] as const) {
    const rel = `${slug}.${ext}`;
    const abs = path.join(productsDir, rel);
    if (existsSync(abs) && statSync(abs).size >= MIN_BYTES) return `/products/${rel}`;
  }
  return null;
}

async function main() {
  if (!existsSync(dumpPath)) {
    console.error("[packshots] Falta catalog-seed.json");
    process.exit(1);
  }
  mkdirSync(gtinDir, { recursive: true });

  const dump = JSON.parse(readFileSync(dumpPath, "utf8")) as { products: SeedProduct[] };
  const inStockOnly = argFlag("in-stock");
  const limit = argNum("limit", 0);
  const onlySlugs = argSet("only-slugs");
  const retryNone = argFlag("retry-none");
  const reassignAll = argFlag("reassign");
  const frozenImages = new Map(dump.products.map((p) => [p.slug, p.image] as const));
  const cache = new Map(
    loadJson<CacheRow[]>(cachePath, []).map((r) => [r.slug, r] as const)
  );
  const gtinCache = new Map(
    loadJson<GtinCacheRow[]>(gtinCachePath, []).map((r) => [r.ean, r] as const)
  );

  const usedHashes = new Set<string>();
  const usedUrls = new Set<string>();
  const placeholderHash = fileHash(path.join(productsDir, "foto-no-encontrada.jpg"));
  if (placeholderHash) usedHashes.add(placeholderHash);
  for (const rel of listProductFiles()) {
    if (rel.startsWith("types/") || rel === "foto-no-encontrada.jpg") continue;
    const abs = path.join(productsDir, rel);
    const hash = fileHash(abs);
    if (hash) usedHashes.add(hash);
  }

  const pending = dump.products
    .filter((p) => {
      if (onlySlugs && !onlySlugs.has(p.slug)) return false;
      if (inStockOnly && (p.onHand ?? 0) <= 0) return false;
      if (argFlag("branded") && (!p.brand || p.brand === "Gadget")) return false;
      if (isNonCatalogProduct(p)) return false;
      const visual = inferVisualType(p.name, p.category, p.brand);
      if (visual === "desktop-pc") return false;
      if (existingSlugFile(p.slug)) return false;
      const gtins = gtinVariants(p);
      const hasGtinFile = gtins.some((g) => {
        const abs = path.join(gtinDir, `${g}.jpg`);
        return existsSync(abs) && statSync(abs).size >= MIN_BYTES;
      });
      if (hasGtinFile && p.image !== PHOTO_NOT_FOUND && !p.image.includes("types/")) {
        return false;
      }
      return p.image === PHOTO_NOT_FOUND || !p.image || p.image.includes("types/");
    })
    .sort((a, b) => (b.onHand ?? 0) - (a.onHand ?? 0));

  const targets = limit ? pending.slice(0, limit) : pending;
  console.log(
    `[packshots] pendientes ${pending.length} · lote ${targets.length}${inStockOnly ? " · solo stock" : ""}`
  );

  let downloaded = 0;
  let upcCalls = 0;
  let icecatHits = 0;
  let bingHits = 0;

  const saveCaches = () => {
    writeFileSync(cachePath, JSON.stringify([...cache.values()], null, 2), "utf8");
    writeFileSync(gtinCachePath, JSON.stringify([...gtinCache.values()], null, 2), "utf8");
  };

  const trySave = (product: SeedProduct, buf: Buffer, ext: "jpg" | "png" | "webp", url: string): string | null => {
    const hash = createHash("sha256").update(buf).digest("hex");
    if (usedHashes.has(hash) || usedUrls.has(url)) return null;
    const destRel = `/products/${product.slug}.${ext}`;
    writeFileSync(path.join(root, "public", destRel.replace(/^\//, "")), buf);
    usedHashes.add(hash);
    usedUrls.add(url);
    return destRel;
  };

  for (const [i, product] of targets.entries()) {
    try {
    const cached = cache.get(product.slug);
    if (cached?.dest && existsSync(path.join(root, "public", cached.dest.replace(/^\//, "")))) {
      continue;
    }
    if (cached?.source === "none" && !retryNone) {
      continue;
    }

    let chosen: { url: string; title?: string; source: CacheRow["source"] } | null = null;

    for (const ean of gtinVariants(product)) {
      let row = gtinCache.get(ean);
      if (!row) {
        const ice = await lookupIcecat(ean);
        await sleep(160);
        if (ice?.imageUrl) {
          row = { ean, source: "icecat", title: ice.title, imageUrl: ice.imageUrl };
          icecatHits += 1;
        } else if (upcCalls < UPC_LIMIT) {
          const upc = await lookupUpcitemdb(ean);
          upcCalls += 1;
          await sleep(200);
          if (upc?.imageUrl) {
            row = { ean, source: "upcitemdb", title: upc.title, imageUrl: upc.imageUrl };
          } else {
            row = { ean, source: "none" };
          }
        } else {
          row = { ean, source: "none" };
        }
        gtinCache.set(ean, row);
      }
      if (row.imageUrl) {
        if (
          row.source === "upcitemdb" &&
          product.brand !== "Gadget" &&
          row.title &&
          !fold(row.title).includes(fold(product.brand))
        ) {
          continue;
        }
        chosen = { url: row.imageUrl, title: row.title, source: row.source };
        break;
      }
    }

    if (!chosen && !shouldSearchRemote(product)) {
      cache.set(product.slug, { slug: product.slug, source: "none" });
      if (i % 15 === 14 || i === targets.length - 1) {
        saveCaches();
        console.log(
          `[packshots] ${i + 1}/${targets.length} · descargadas ${downloaded} · icecat ${icecatHits} · bing ${bingHits} · upc ${upcCalls}`
        );
      }
      continue;
    }

    if (!chosen) {
      const guessed: string[] = [];
      if (product.brand === "JYR") {
        for (const m of modelKeys(product)) {
          const dashed = m
            .toLowerCase()
            .replace(/([a-z]+)(\d+)/i, "$1-$2")
            .replace(/(\d+)([a-z]+)/i, "$1-$2");
          guessed.push(`https://jyrtechnology.com.co/producto/${dashed}/`);
          guessed.push(`https://jyrtechnology.com.co/producto/${m.toLowerCase()}/`);
          if (/long lasting sound/i.test(product.name)) {
            guessed.push(`https://jyrtechnology.com.co/producto/long-lasting-sound-${dashed}/`);
          }
        }
      }
      if (!argFlag("fast")) {
        const q = searchQuery(product);
        const models = modelKeys(product).slice(0, 3).join(" ");
        const site = product.brand !== "Gadget" ? BRAND_SITE[product.brand] : undefined;
        guessed.push(
          ...(site ? await searchDuckDuckGoPages(`${models || q} site:${site}`) : []),
          ...(await searchDuckDuckGoPages(models ? `${product.brand} ${models}` : q))
        );
      }
      const pages = guessed.slice(0, 6);
      const seenPage = new Set<string>();
      for (const page of pages) {
        if (seenPage.has(page)) continue;
        seenPage.add(page);
        const og = await extractOgImage(page);
        await sleep(120);
        if (!og?.imageUrl) continue;
        if (scoreText(product, og.title ?? page, page, og.imageUrl) <= 0) continue;
        chosen = { url: og.imageUrl, title: og.title, source: "page" };
        break;
      }
    }

    if (!chosen) {
      const q = searchQuery(product);
      const visual = inferVisualType(product.name, product.category, product.brand);
      const site = product.brand !== "Gadget" ? BRAND_SITE[product.brand] : undefined;
      const queries: Array<{ query: string; host?: string; source: CacheRow["source"] }> = [];
      if (!ML_UNSAFE.has(visual)) {
        queries.push({ query: `${q} site:mercadolibre.com.co`, host: "mercadolibre.com", source: "bing-ml" });
      }
      if (site) queries.push({ query: `${q} site:${site}`, host: site, source: "bing-brand" });
      queries.push({ query: `${q} packshot OR producto`, source: "bing" });

      for (const row of queries) {
        const hits = await searchBing(row.query);
        await sleep(420 + Math.floor(Math.random() * 180));
        const ranked = hits
          .map((hit) => ({ hit, score: scoreHit(product, hit, row.host) }))
          .filter((x) => x.score >= 20)
          .sort((a, b) => b.score - a.score);
        const best = ranked[0];
        if (best) {
          chosen = { url: best.hit.murl, title: best.hit.title, source: row.source };
          bingHits += 1;
          break;
        }
      }
    }

    if (chosen) {
      const file = await download(chosen.url);
      const dest = file ? trySave(product, file.buf, file.ext, chosen.url) : null;
      if (dest) {
        downloaded += 1;
        cache.set(product.slug, {
          slug: product.slug,
          source: chosen.source,
          title: chosen.title,
          imageUrl: chosen.url,
          dest,
        });
        product.image = dest;
        console.log(`[packshots] + ${product.slug} ← ${chosen.source}`);
      } else {
        cache.set(product.slug, { slug: product.slug, source: "none" });
      }
    } else {
      cache.set(product.slug, { slug: product.slug, source: "none" });
    }
    } catch (err) {
      console.warn(`[packshots] skip ${product.slug}:`, err instanceof Error ? err.message : err);
      cache.set(product.slug, { slug: product.slug, source: "none" });
    }

    if (i % 15 === 14 || i === targets.length - 1) {
      saveCaches();
      console.log(
        `[packshots] ${i + 1}/${targets.length} · descargadas ${downloaded} · icecat ${icecatHits} · bing ${bingHits} · upc ${upcCalls}`
      );
    }
  }

  saveCaches();

  const files = listProductFiles();
  const assigned = assignUniqueProductImages(dump.products, files);
  const usedOfficial = new Set<string>();
  let assignedCount = 0;

  if (!reassignAll) {
    for (const p of dump.products) {
      const prev = frozenImages.get(p.slug);
      if (isOfficialImage(prev)) {
        p.image = prev as string;
        usedOfficial.add(normalizeImageKey(prev as string));
      }
    }
    for (const p of dump.products) {
      if (isOfficialImage(p.image)) {
        const key = normalizeImageKey(p.image);
        if (!usedOfficial.has(key)) {
          usedOfficial.add(key);
          if (p.image !== frozenImages.get(p.slug)) assignedCount += 1;
        }
        continue;
      }
      if (isNonCatalogProduct(p)) {
        p.image = PHOTO_NOT_FOUND;
        continue;
      }
      const next = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
      if (!isOfficialImage(next) || usedOfficial.has(normalizeImageKey(next))) {
        p.image = PHOTO_NOT_FOUND;
        continue;
      }
      p.image = next;
      assignedCount += 1;
      usedOfficial.add(normalizeImageKey(next));
    }
  } else {
    for (const p of dump.products) {
      const next = assigned.bySlug.get(p.slug) ?? PHOTO_NOT_FOUND;
      if (p.image !== next) assignedCount += 1;
      p.image = next;
    }
  }

  writeFileSync(dumpPath, JSON.stringify(dump, null, 2), "utf8");
  const officialNow = dump.products.filter((p) => isOfficialImage(p.image)).length;
  const placeholderNow = dump.products.filter((p) => !isOfficialImage(p.image)).length;
  console.log(
    `[packshots] seed ${assignedCount} · oficiales ${officialNow} · foto no encontrada ${placeholderNow} · archivos nuevos ${downloaded}`
  );
}

main().catch((err) => {
  console.error("[packshots]", err);
  process.exit(1);
});
