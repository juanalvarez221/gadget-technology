/**
 * Classify Eleventa inventory rows into storefront products.
 * Specs and copy are derived from the SKU name. never generic filler.
 */

import { slugify } from "@/modules/admin/catalog/catalogSchemas";
import type { Product, ProductCondition, UsageProfile } from "@/data/products";
import type { ProductFilterSpecs } from "@/types/filterSpecs";
import { polishProductName } from "@/lib/catalog/polishProductName";
import { PHOTO_NOT_FOUND } from "@/lib/catalog/productVisualType";

export interface InventorySourceRow {
  sku: string;
  name: string;
  priceCop: number;
  stock: number;
}

export type StoreCategory =
  | "portatiles"
  | "tablets"
  | "monitores"
  | "componentes"
  | "webcams"
  | "audio"
  | "mouses"
  | "teclados"
  | "impresion"
  | "accesorios"
  | "energia"
  | "redes";

export interface ClassifiedProduct extends Product {
  sku: string;
  onHand: number;
  supplierOrderable: true;
}

const NON_CATALOG = [
  /\bpapa\b/i,
  /\bcapira\b/i,
  /\bplátano\b/i,
  /\bplatano\b/i,
  /\byuca\b/i,
  /\bcelular\b/i,
  /\biphone\b/i,
  /\bsmartphone\b/i,
];

const BRANDS: Array<{ re: RegExp; brand: string }> = [
  { re: /\blogitech\b/i, brand: "Logitech" },
  { re: /\bhp\b/i, brand: "HP" },
  { re: /\bacer\b/i, brand: "Acer" },
  { re: /\bdell\b/i, brand: "Dell" },
  { re: /\blenovo\b|\bthinkpad\b|\bthinpad\b|\bideapad\b|\bloq\b/i, brand: "Lenovo" },
  { re: /\basus\b/i, brand: "Asus" },
  { re: /\bmsi\b/i, brand: "MSI" },
  { re: /\bkingston\b/i, brand: "Kingston" },
  { re: /\badata\b/i, brand: "ADATA" },
  { re: /\bsamsung\b/i, brand: "Samsung" },
  { re: /\bxpg\b/i, brand: "XPG" },
  { re: /\battack\s*shark\b/i, brand: "Attack Shark" },
  { re: /\bgravastar\b/i, brand: "Gravastar" },
  { re: /\bonikuma\b|\bonicuma\b/i, brand: "Onikuma" },
  { re: /\btrust\b/i, brand: "Trust" },
  { re: /\bjbl\b/i, brand: "JBL" },
  { re: /\bjyr\b/i, brand: "JYR" },
  { re: /\bunitec\b/i, brand: "Unitec" },
  { re: /\bjanus\b/i, brand: "Janus" },
  { re: /\bnextron\b/i, brand: "Nextron" },
  { re: /\bkaspersky\b/i, brand: "Kaspersky" },
  { re: /\blexar\b/i, brand: "Lexar" },
  { re: /\bapple\b|\bipad\b|\bmacbook\b/i, brand: "Apple" },
  { re: /\bxiaomi\b/i, brand: "Xiaomi" },
  { re: /\bhuawei\b/i, brand: "Huawei" },
  { re: /\bmicrosoft\b|\bsurface\b/i, brand: "Microsoft" },
  { re: /\blg\b/i, brand: "LG" },
  { re: /\bbenq\b/i, brand: "BenQ" },
  { re: /\bviewsonic\b/i, brand: "ViewSonic" },
  { re: /\bcorsair\b/i, brand: "Corsair" },
  { re: /\brazer\b/i, brand: "Razer" },
  { re: /\bhyperx\b/i, brand: "HyperX" },
  { re: /\bgigabyte\b/i, brand: "Gigabyte" },
  { re: /\bcooler\s*master\b/i, brand: "Cooler Master" },
  { re: /\bepson\b/i, brand: "Epson" },
  { re: /\bzebra\b/i, brand: "Zebra" },
  { re: /\bcitizen\b/i, brand: "Citizen" },
  { re: /\bxprinter\b/i, brand: "Xprinter" },
  { re: /\bbixolon\b/i, brand: "Bixolon" },
  { re: /\bredragon\b|\bred\s*dragon\b/i, brand: "Redragon" },
  { re: /\bgenius\b/i, brand: "Genius" },
  { re: /\btp-?link\b/i, brand: "TP-Link" },
  { re: /\bugreen\b/i, brand: "Ugreen" },
  { re: /\bbaseus\b/i, brand: "Baseus" },
  { re: /\banker\b/i, brand: "Anker" },
  { re: /\bintel\b/i, brand: "Intel" },
  { re: /\bamd\b|\bryzen\b/i, brand: "AMD" },
  { re: /\bnvidia\b|\brtx\b|\bgtx\b/i, brand: "NVIDIA" },
  { re: /\bwestern\s*digital\b|\bwd\b/i, brand: "Western Digital" },
  { re: /\bseagate\b/i, brand: "Seagate" },
  { re: /\bcrucial\b/i, brand: "Crucial" },
  { re: /\bteamgroup\b|\bteam\s*group\b/i, brand: "TeamGroup" },
  { re: /\bpatriot\b/i, brand: "Patriot" },
  { re: /\bthermaltake\b/i, brand: "Thermaltake" },
  { re: /\bnzxt\b/i, brand: "NZXT" },
  { re: /\blian\s*li\b/i, brand: "Lian Li" },
  { re: /\bcitizen\b/i, brand: "Citizen" },
  { re: /\biconnex\b/i, brand: "Iconnex" },
  { re: /\bneotek\b/i, brand: "Neotek" },
  { re: /\brxe\b/i, brand: "RXE" },
  { re: /\battech\b/i, brand: "Attech" },
];

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function upper(s: string): string {
  return norm(s).toUpperCase();
}

export function inferBrand(name: string, sku: string): string {
  const hay = `${name} ${sku}`;
  for (const row of BRANDS) {
    if (row.re.test(hay)) return row.brand;
  }
  return "Gadget";
}

export function inferCondition(name: string, sku: string): ProductCondition {
  const hay = upper(`${name} ${sku}`);
  if (
    /\b2DA\b/.test(hay) ||
    /\bREACOND/.test(hay) ||
    /\bREFURB/.test(hay) ||
    /\bUSADO\b/.test(hay) ||
    /\bUSED\b/.test(hay) ||
    /^AIO X /.test(hay) ||
    /\bX HP\b/.test(hay) ||
    /\bX PORTATIL\b/.test(hay) ||
    /\bPORTATIL X\b/.test(hay)
  ) {
    return "refurbished";
  }
  return "new";
}

function match(hay: string, re: RegExp): boolean {
  return re.test(hay);
}

export function inferCategory(name: string, sku: string): StoreCategory {
  const hay = upper(`${name} ${sku}`);

  if (match(hay, /\bTABLET\b|\bIPAD\b|\bGALAXY TAB\b|\bMATEPAD\b|\bSURFACE GO\b/)) {
    return "tablets";
  }
  // Recambios primero: "batería de portátil ThinkPad" no es un portátil.
  if (match(hay, /\bBATERIA\b|\bBATTERY\b/)) return "accesorios";
  if (match(hay, /\bCARGADOR\b|\bCHARGER\b/) && !match(hay, /\bCARGA CONTINUA\b/)) {
    return "accesorios";
  }
  if (
    match(hay, /\bPANTALLA\b/) &&
    match(hay, /\bPORTATIL\b|\bLAPTOP\b/) &&
    !match(hay, /\bAIO\b|\bTODO EN UNO\b/)
  ) {
    return "accesorios";
  }
  if (match(hay, /\bPORTATIL\b|\bLAPTOP\b|\bNOTEBOOK\b|\bIDEAPAD\b|\bTHINKPAD\b|\bELITEBOOK\b|\bLATITUDE\b|\bVIVOBOOK\b|\bPAVILION\b|\bVICTUS\b|\bLOQ\b|\bNITRO\b|\bTUF\b|\bPREDATOR\b|\bHELIOS\b|\bKATANA\b|\bCYBORG\b|\bENVY\b/)) {
    return "portatiles";
  }
  if (match(hay, /\bAIO\b|\bALL[\s-]?IN[\s-]?ONE\b/)) return "portatiles";
  if (match(hay, /\bWEBCAM\b|\bCAMARA WEB\b|\bSTREAMCAM\b|\bLIFECAM\b|\bBRIO\b|\bKIYO\b/)) {
    return "webcams";
  }
  if (match(hay, /\bIMPRESORA\b|\bTERMICA\b|\bXPRINTER\b|\bBIXOLON\b|\bEPSON TM\b|\bZEBRA\b|\bRONGTA\b|\bPOS58\b|\bPOS 58\b|\bTICKET\b/)) {
    return "impresion";
  }
  if (match(hay, /\bMONITOR\b/)) return "monitores";
  if (match(hay, /\bPAD\s*MOUSE\b|\bPADMOUSE\b|\bMOUSEPAD\b/)) return "accesorios";
  if (match(hay, /\bTECLADO\b|\bKEYBOARD\b|\bCOMBO TECLADO\b/)) return "teclados";
  if (match(hay, /\bMOUSE\b|\bRATON\b/)) return "mouses";
  if (match(hay, /\bDIADEMA\b|\bAURICULAR\b|\bAUDIFONO\b|\bHEADSET\b|\bPARLANTE\b|\bSPEAKER\b|\bBARRA DE SONIDO\b/)) {
    return "audio";
  }
  if (match(hay, /\bREGULADOR\b|\bESTABILIZADOR\b|\bUPS\b|\bMULTITOMA\b|\bSUPRESOR\b/)) {
    return "energia";
  }
  // Torre / kit ensamblado antes que redes: "BOARD … WIFI" no es un dongle.
  if (match(hay, /\bCPU\b/) && match(hay, /\bSSD\b|\bRAM\b/)) return "componentes";
  if (
    match(
      hay,
      /\bRAM\b|\bSSD\b|\bNVME\b|\bHDD\b|\bDISCO\b|\bCHASIS\b|\bGABINETE\b|\bFUENTE\b|\bBOARD\b|\bMOTHERBOARD\b|\bCOOLER\b|\bDISIPADOR\b|\bPROCESADOR\b|\bRTX\b|\bGTX\b|\bGEFORCE\b|\bRADEON\b|\bTARJETA\s*(DE\s*)?(VIDEO|GRAFICA|GR[AÁ]FICA)\b|\bRX\s?\d{3,4}\b|\bCORE I[3579]\b|\bRYZEN\b/
    )
  ) {
    return "componentes";
  }
  if (
    match(
      hay,
      /\bADAPTADOR\b|\bADAPTADOR WIFI\b|\bUSB WIFI\b|\bDONGLE WIFI\b|\bBLUETHO+O\b|\bBLUETOOTH\b|\bRJ45\b|\bSWITCH DE RED\b|\bREPETIDOR\b|\bROUTER\b|\bDONGLE\b|\bHUB USB\b/
    )
  ) {
    return "redes";
  }
  if (
    match(
      hay,
      /\bFUNDA\b|\bMORRAL\b|\bMALETIN\b|\bSOPORTE\b|\bBASE\b|\bACRILICO\b|\bCOOLER PAD\b|\bBASE REFRIGER/
    )
  ) {
    return "accesorios";
  }
  if (match(hay, /\bANTIVIRUS\b|\bLICENCIA\b|\bOFFICE 365\b|\bWINDOWS\b/)) {
    return "accesorios";
  }

  return "accesorios";
}

function parseRamGb(hay: string): number | undefined {
  const labeled = hay.match(/RAM\s*(\d+)\s*GB/i);
  if (labeled) {
    const n = Number(labeled[1]);
    if (n > 0 && n <= 128) return n;
  }
  const ddr = hay.match(/(\d+)\s*GB\s*DDR[345]/i);
  if (ddr) {
    const n = Number(ddr[1]);
    if (n > 0 && n <= 128) return n;
  }
  return undefined;
}

function parseStorage(hay: string): string | undefined {
  const tb = hay.match(/\b(\d+(?:[.,]\d+)?)\s*TB\b/i);
  if (tb) return `${tb[1].replace(",", ".")} TB`;
  const gb = hay.match(/\b(128|240|250|256|480|500|512|960|1000|1024|2000)\s*GB\b/i);
  if (gb && /\bSSD\b|\bNVME\b|\bHDD\b|\bDISCO\b/i.test(hay)) return `${gb[1]} GB`;
  return undefined;
}

function parseInches(hay: string): number | undefined {
  const m = hay.match(/\b(\d{2}(?:[.,]\d)?)\s*(?:["”]|PULGAD|PULG)?\b/);
  if (!m) return undefined;
  const n = Number(m[1].replace(",", "."));
  if (n >= 10 && n <= 49) return n;
  return undefined;
}

function parseHz(hay: string): number | undefined {
  const m = hay.match(/\b(\d{2,3})\s*HZ\b/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  return n >= 60 && n <= 360 ? n : undefined;
}

function parseWattage(hay: string): number | undefined {
  const m = hay.match(/\b(\d{3,4})\s*W\b/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  return n >= 200 && n <= 1600 ? n : undefined;
}

function parseVa(hay: string): number | undefined {
  const m = hay.match(/\b(\d{3,4})\s*VA\b/i);
  if (!m) return undefined;
  return Number(m[1]);
}

function componentType(hay: string, category: StoreCategory): string | undefined {
  if (category !== "componentes") return undefined;
  if (/\bRTX\b|\bGTX\b|\bGPU\b|\bRADEON\b/.test(hay)) return "gpu";
  if (/\bFUENTE\b|\bPSU\b|\b\d{3,4}\s*W\b/.test(hay)) return "psu";
  if (/\bRAM\b|\bDDR[345]\b/.test(hay)) return "ram";
  if (/\bSSD\b|\bNVME\b|\bHDD\b|\bDISCO\b/.test(hay)) return "storage";
  if (/\bBOARD\b|\bMOTHERBOARD\b/.test(hay)) return "motherboard";
  return undefined;
}

function usageFor(category: StoreCategory, hay: string): UsageProfile {
  if (/\bGAMER\b|\bGAMING\b|\bRGB\b|\bRTX\b|\bGTX\b/.test(hay)) return "gaming";
  if (category === "portatiles") {
    if (/\bI[79]\b|\bRYZEN\s*[79]\b|\bRTX\b/.test(hay)) return "creator";
    if (/\bTHINKPAD\b|\bELITEBOOK\b|\bLATITUDE\b|\bBUSINESS\b/.test(hay)) {
      return "business";
    }
    return "office";
  }
  if (category === "impresion") return "business";
  if (category === "webcams") return "office";
  if (category === "mouses" || category === "teclados") {
    return /\bGAMER\b|\bGAMING\b|\bMECHANICAL\b/.test(hay) ? "gaming" : "office";
  }
  if (category === "componentes") {
    const t = componentType(hay, category);
    if (t === "gpu") return "gaming";
    if (t === "ram" || t === "storage" || t === "psu") return "general";
  }
  return "general";
}

function titleCaseName(raw: string): string {
  return polishProductName(raw);
}

function highlight(
  category: StoreCategory,
  hay: string,
  specs: ProductFilterSpecs,
  condition: ProductCondition
): string[] {
  const chips: string[] = [];
  if (condition === "refurbished") chips.push("Reacondicionado");
  if (specs.ramGb) chips.push(`RAM: ${specs.ramGb} GB`);
  const storage = parseStorage(hay);
  if (storage) chips.push(`Almacenamiento: ${storage}`);
  const cpu = hay.match(/\b((?:CORE\s*)?I[3579](?:-\d+)?(?:\s*\d+\s*TH|\s*\d+\s*GENERACION)?|RYZEN\s*[3579](?:\s*\d{3,4})?)\b/i);
  if (cpu) chips.push(`CPU: ${cpu[1].replace(/\s+/g, " ")}`);
  if (specs.screenInches) chips.push(`Pantalla: ${specs.screenInches}"`);
  if (specs.screenHz) chips.push(`${specs.screenHz} Hz`);
  if (specs.refreshHz) chips.push(`${specs.refreshHz} Hz`);
  if (/\bFHD\b|\bFULL\s*HD\b|\b1080\b/.test(hay)) chips.push("Full HD");
  if (/\bIPS\b/.test(hay)) chips.push("Panel IPS");
  if (/\bTACTIL\b|\bTOUCH\b/.test(hay)) chips.push("Pantalla táctil");
  if (/\bDDR4\b/.test(hay)) chips.push("DDR4");
  if (/\bDDR5\b/.test(hay)) chips.push("DDR5");
  if (/\bNVME\b/.test(hay)) chips.push("NVMe");
  if (/\bSATA\b/.test(hay)) chips.push("SATA");
  if (specs.wattage) chips.push(`${specs.wattage} W`);
  const va = parseVa(hay);
  if (va) chips.push(`${va} VA`);
  if (specs.wireless) chips.push("Inalámbrico");
  if (specs.hasMicrophone) chips.push("Micrófono integrado");
  if (specs.rgb) chips.push("RGB");
  if (/\bATX\b/.test(hay)) chips.push("Formato ATX");
  if (category === "redes" && /\b1000\b|\bGIGA\b/.test(hay)) chips.push("Gigabit");
  if (/\bBLUETHO+O\s*5|\bBLUETOOTH\s*5/.test(hay)) chips.push("Bluetooth 5");
  if (/\bTYPE\s*C\b|\bUSB[\s-]?C\b/.test(hay)) chips.push("USB-C");
  if (/\b1\s*MS\b/.test(hay)) chips.push("1 ms");

  const unique = [...new Set(chips)].slice(0, 6);
  if (unique.length >= 3) return unique;

  const fallbacks: Record<StoreCategory, string[]> = {
    portatiles: ["Uso diario o profesional", "Windows listo", "Despacho nacional"],
    tablets: ["Pantalla táctil", "Movilidad", "Multimedia / estudio"],
    monitores: ["Entrada de video", "Uso de escritorio", "Montaje estándar"],
    componentes: ["Pieza de upgrade", "Verificar compatibilidad", "Instalación en equipo"],
    webcams: ["Plug and play", "Reuniones / clases", "USB"],
    audio: ["Uso prolongado", "Conexión directa", "Voz o música"],
    mouses: ["Sensor óptico", "Uso de escritorio", "Click preciso"],
    teclados: ["Escritura diaria", "Conexión directa", "Layout estándar"],
    impresion: ["Ticket / comprobante", "Uso comercial", "Interfaz de mostrador"],
    accesorios: ["Complemento de setup", "Uso diario", "Compatible con equipos estándar"],
    energia: ["Protección eléctrica", "Uso de escritorio", "Picos de tensión"],
    redes: ["Conectividad", "Plug and play", "PC / portátil"],
  };
  for (const chip of fallbacks[category]) {
    if (unique.length >= 3) break;
    if (!unique.includes(chip)) unique.push(chip);
  }
  return unique.slice(0, 6);
}

function copyFor(input: {
  name: string;
  brand: string;
  category: StoreCategory;
  condition: ProductCondition;
  hay: string;
  specs: ProductFilterSpecs;
  onHand: number;
}): Pick<Product, "verdict" | "certainty" | "certaintyProfile" | "forWho" | "notForWho" | "variant"> {
  const { name, brand, category, condition, hay, specs, onHand } = input;
  const stockLine = "Envío a todo el país.";

  const refurbished =
    condition === "refurbished"
      ? "Es reacondicionado (muy buen estado, revisado): no es equipo nuevo de fábrica."
      : "";

  const profiles: Record<
    StoreCategory,
    { certaintyProfile: string; forWho: string[]; notForWho: string[]; verdict: string }
  > = {
    portatiles: {
      certaintyProfile: specs.ramGb
        ? `portátil ${specs.ramGb} GB RAM`
        : "portátil de uso general",
      forWho: [
        specs.ramGb && specs.ramGb >= 16 ? "Trabajo con muchas pestañas / Office pesado" : "Estudio y oficina",
        /\bTACTIL\b/.test(hay) ? "Quien prefiere pantalla táctil" : "Movilidad diaria",
      ],
      notForWho: [
        /\bRTX\b|\bGTX\b/.test(hay) ? "Quien busca ultraportátil silencioso" : "Juegos AAA en ultra",
        "Quien necesita workstation certificada sin revisar ficha",
      ],
      verdict: `${name} de ${brand} se elige por la configuración que trae de fábrica, no por el marketing del chasis. ${
        specs.ramGb ? `Sale con ${specs.ramGb} GB de RAM` : "Revisá RAM y almacenamiento"
      }${parseStorage(hay) ? ` y ${parseStorage(hay)} de disco` : ""}. ${
        /\bI7\b|\bRYZEN\s*7/.test(hay)
          ? "Sirve para carga seria de oficina, clases y edición liviana; no sustituye un desktop gamer si no trae GPU dedicada."
          : "Sirve para estudio, correo y Office; se queda corto si vas a editar 4K o jugar títulos exigentes."
      } ${refurbished} ${stockLine}`,
    },
    tablets: {
      certaintyProfile: specs.screenInches
        ? `tablet ${specs.screenInches}"`
        : "tablet de uso general",
      forWho: ["Estudio / apuntes", "Multimedia y lectura"],
      notForWho: ["Reemplazo de portátil para Excel pesado", "Edición de video larga"],
      verdict: `${name} de ${brand} es para pantalla en la mano: clases, notas y video. No sustituye un portátil si vas a escribir mucho o a abrir decenas de archivos de Office. ${refurbished} ${stockLine}`,
    },
    monitores: {
      certaintyProfile: specs.screenInches
        ? `monitor ${specs.screenInches}"${specs.refreshHz ? ` ${specs.refreshHz} Hz` : ""}`
        : "monitor de escritorio",
      forWho: [
        specs.refreshHz && specs.refreshHz >= 100 ? "Juego o cursor más fluido" : "Escritorio de oficina",
        "Segundo pantalla para productividad",
      ],
      notForWho: [
        specs.refreshHz && specs.refreshHz >= 144
          ? "Quien no tiene GPU que mueva esos Hz"
          : "Diseño de color profesional sin calibrar",
      ],
      verdict: `${name} de ${brand} ${
        specs.screenInches ? `abre ${specs.screenInches}" de área útil` : "amplía el escritorio"
      }${specs.refreshHz ? ` a ${specs.refreshHz} Hz` : ""}. ${
        /\bIPS\b/.test(hay)
          ? "Panel IPS: ángulos más estables que VA barato para Office y video."
          : "Confirmá panel e inputs (HDMI/DP) contra tu equipo."
      } Los Hz extra solo se notan si la fuente de video los entrega. ${refurbished} ${stockLine}`,
    },
    componentes: {
      certaintyProfile: componentType(hay, category)
        ? `componente ${componentType(hay, category)}`
        : "pieza de PC",
      forWho: ["Upgrade o armado de PC", "Reposición de pieza específica"],
      notForWho: ["Quien no verificó socket, generación o formato", "Laptop si la pieza es de desktop"],
      verdict: `${name} de ${brand} es una pieza, no un equipo completo. ${
        componentType(hay, category) === "ram"
          ? "Confirmá generación (DDR4 vs DDR5), formato (SODIMM portátil vs DIMM desktop) y voltaje antes de pagar."
          : componentType(hay, category) === "storage"
            ? "Confirmá interfaz (NVMe M.2 vs SATA) y si el equipo tiene bahía o slot libre."
            : componentType(hay, category) === "psu"
              ? "La potencia tiene que cubrir GPU + CPU con holgura; no basta con el número de watts del sticker."
              : componentType(hay, category) === "gpu"
                ? "Requiere fuente, gabinete y slot PCIe acordes. No entra en un portátil."
                : "Cruzá socket, formato y conectores con el equipo destino."
      } ${refurbished} ${stockLine}`,
    },
    webcams: {
      certaintyProfile: "cámara USB para reuniones",
      forWho: ["Clases y juntas", "Streaming liviano"],
      notForWho: ["Producción de video con óptica interchangeable"],
      verdict: `${name} de ${brand} es cámara de escritorio: se conecta y listo. La imagen depende más de la luz de la habitación que del modelo. No la vendas como cine si el cuarto está oscuro. ${stockLine}`,
    },
    audio: {
      certaintyProfile: /\bPARLANTE\b/.test(hay) ? "parlante" : "diadema / audio personal",
      forWho: [
        /\bPARLANTE\b/.test(hay) ? "Ambiente / fiesta chica" : "Llamadas o clases",
        /\bGAMER\b/.test(hay) ? "Juego con micrófono" : "Uso diario",
      ],
      notForWho: [
        /\bPARLANTE\b/.test(hay) ? "Monitoreo de estudio calibrado" : "Aislamiento de estudio profesional",
      ],
      verdict: `${name} de ${brand} ${
        /\bPARLANTE\b/.test(hay)
          ? "es altavoz: volumen y graves para un cuarto, no para un escenario."
          : /\bMIC\b|\bDIADEMA\b/.test(hay)
            ? "priorizá micrófono y comodidad en sesiones largas; el RGB no mejora la voz."
            : "es audio de uso diario: confirmá si es jack 3.5 mm, USB o inalámbrico según tu equipo."
      } ${stockLine}`,
    },
    mouses: {
      certaintyProfile: specs.wireless ? "mouse inalámbrico" : "mouse con cable",
      forWho: [
        specs.wireless ? "Escritorio sin cable a la vista" : "Uso continuo sin pensar en pila",
        /\bGAMER\b|\bG\d{3}/.test(hay) ? "Juego / sensor más rápido" : "Oficina y estudio",
      ],
      notForWho: [
        specs.wireless ? "Quien no quiere cargar o cambiar pila" : "Quien necesita libertad total de cable",
      ],
      verdict: `${name} de ${brand} ${
        specs.wireless
          ? "es inalámbrico: menos enredo, dependencia de pila o receptor."
          : "va por cable: cero latencia de radio y sin olvidar la carga."
      } ${
        /\bGAMER\b|\bRGB\b/.test(hay)
          ? "Si es para Office, el RGB no suma; si es para juego, mirá el sensor y el peso, no las luces."
          : "Perfil de productividad: clicks y agarre, no espectáculo."
      } ${stockLine}`,
    },
    teclados: {
      certaintyProfile: /\bMECHANICAL\b|\bMECANIC/.test(hay)
        ? "teclado mecánico"
        : "teclado de oficina",
      forWho: [
        /\bCOMBO\b/.test(hay) ? "Setup básico teclado + mouse" : "Escritura diaria",
      ],
      notForWho: ["Layout distinto al que necesitás (español vs inglés) sin confirmar"],
      verdict: `${name} de ${brand} ${
        /\bCOMBO\b/.test(hay)
          ? "es combo: sirve para armar un puesto rápido; el mouse del pack rara vez es de alto sensor."
          : /\bMECHANICAL\b|\bMECANIC/.test(hay)
            ? "es mecánico: mejor respuesta al tipear, más ruido que un membrana de oficina."
            : "es teclado de uso diario. Confirmá conexión (USB, inalámbrico, receptor) y si el layout es latino."
      } ${stockLine}`,
    },
    impresion: {
      certaintyProfile: "impresión térmica POS",
      forWho: ["Caja / mostrador", "Tickets y comandas"],
      notForWho: ["Impresión de fotos o documentos A4"],
      verdict: `${name} de ${brand} es de negocio: rollo térmico, no cartucho de casa. Confirmá ancho de papel e interfaz (USB/Ethernet) contra tu software de caja. ${stockLine}`,
    },
    accesorios: {
      certaintyProfile: "accesorio de setup",
      forWho: ["Complementar portátil o PC", "Uso diario en escritorio"],
      notForWho: ["Quien espera que reemplace una pieza interna del equipo"],
      verdict: `${name} de ${brand} es complemento, no el equipo. ${
        /\bBATERIA\b|\bBATTERY\b/.test(hay)
          ? "Es recambio de batería, no un portátil. Confirmá modelo exacto (ThinkPad, Latitude, etc.) antes de comprar."
          : /\bCARGADOR\b|\bCHARGER\b/.test(hay)
            ? "Es cargador/repuesto: cruzá conector y wattage con el equipo, no asumas que entra en cualquier marca."
            : /\bFUNDA\b|\bMORRAL\b/.test(hay)
          ? "Medí pulgadas del portátil contra la funda; 14\" no es 15.6\"."
          : /\bPAD\b/.test(hay)
            ? "Superficie de deslizamiento: útil, no cambia el sensor del mouse."
            : /\bSOPORTE\b|\bBASE\b/.test(hay)
              ? "Alza y ventila; no aumenta el rendimiento de CPU por sí solo."
              : /\bANTIVIRUS\b/.test(hay)
                ? "Licencia por tiempo y número de PCs: leé vigencia antes de activar."
                : "Confirmá compatibilidad (pulgadas, USB, modelo) antes de cerrar."
      } ${stockLine}`,
    },
    energia: {
      certaintyProfile: parseVa(hay) ? `protección ${parseVa(hay)} VA` : "protección eléctrica",
      forWho: ["Puesto de trabajo con picos de luz", "PC de escritorio o POS"],
      notForWho: ["Sustituto de planta eléctrica / backup largo si es solo regulador"],
      verdict: `${name} de ${brand} ${
        /\bUPS\b/.test(hay)
          ? "es UPS: aguanta un corte corto para apagar bien. No es planta."
          : /\bMULTITOMA\b/.test(hay)
            ? "reparte tomas; confirmá si filtra picos o es solo extensión."
            : "regula o absorbe picos. El VA tiene que cubrir la carga real (PC + monitor), no el deseo."
      } ${stockLine}`,
    },
    redes: {
      certaintyProfile: "conectividad PC / portátil",
      forWho: ["Sumar Ethernet, Wi-Fi o Bluetooth al equipo", "Puesto sin esa interfaz de fábrica"],
      notForWho: ["Reemplazo de un router de casa completo si es solo dongle"],
      verdict: `${name} de ${brand} agrega un puerto o radio que el equipo no trae. ${
        /\bRJ45\b|\bETHERNET\b|\b1000\b/.test(hay)
          ? "Para cable: confirmá USB-A vs USB-C y si el adaptador es gigabit de verdad."
          : /\bWIFI\b/.test(hay)
            ? "El dongle Wi-Fi depende de la red y de los drivers; no hace milagros en un módem saturado."
            : "Bluetooth o hub: mirá versión y sistema operativo antes de instalar."
      } ${stockLine}`,
    },
  };

  const block = profiles[category];
  const certainty: Product["certainty"] =
    specs.ramGb || specs.screenInches || componentType(hay, category)
      ? "alto"
      : "medio";

  return {
    certainty,
    certaintyProfile: block.certaintyProfile,
    verdict: block.verdict.replace(/\s+/g, " ").trim(),
    forWho: block.forWho,
    notForWho: block.notForWho,
    variant: onHand >= 8 ? "recommended" : "standard",
  };
}

function buildFilterSpecs(category: StoreCategory, hay: string): ProductFilterSpecs {
  const specs: ProductFilterSpecs = {};
  const ram = parseRamGb(hay);
  if (ram) specs.ramGb = ram;
  const inches = parseInches(hay);
  if (inches && (category === "portatiles" || category === "tablets" || category === "monitores")) {
    specs.screenInches = inches;
  }
  const hz = parseHz(hay);
  if (hz && category === "portatiles") specs.screenHz = hz;
  if (hz && category === "monitores") specs.refreshHz = hz;
  if (/\bOLED\b/.test(hay)) specs.screenOled = true;
  if (/\bFHD\b|\b1080\b/.test(hay)) specs.resolution = "1080p";
  if (/\bQHD\b|\b1440\b/.test(hay)) specs.resolution = "1440p";
  if (/\b4K\b|\bUHD\b/.test(hay)) specs.resolution = "4k";
  if (/\bRTX\b/.test(hay)) {
    specs.dedicatedGpu = true;
    specs.gpuFamily = "nvidia-rtx";
  } else if (/\bGTX\b/.test(hay)) {
    specs.dedicatedGpu = true;
    specs.gpuFamily = "nvidia-gtx";
  } else if (category === "portatiles") {
    specs.dedicatedGpu = false;
  }
  const ctype = componentType(hay, category);
  if (ctype) specs.componentType = ctype;
  const watts = parseWattage(hay);
  if (watts) specs.wattage = watts;
  if (category === "audio") {
    specs.hasMicrophone = /\bDIADEMA\b|\bHEADSET\b|\bMIC\b/.test(hay);
    specs.connection = /\bINALAMBR|\bBLUETOOTH\b|\bBT\b/.test(hay)
      ? "wireless"
      : "wired";
  }
  if (category === "mouses") {
    specs.wireless = /\bINALAMBR|\bWIRELESS\b|\bM170\b|\bM190\b|\bM280\b|\bG305\b/.test(hay);
    specs.rgb = /\bRGB\b|\bGAMER\b/.test(hay);
  }
  if (category === "webcams") {
    if (/\b4K\b/.test(hay)) specs.maxResolution = "4k";
    else if (/\b1080\b|\bFHD\b/.test(hay)) specs.maxResolution = "1080p";
    else specs.maxResolution = "720p";
  }
  if (category === "impresion") {
    if (/\b58\b/.test(hay)) specs.paperWidthMm = 58;
    if (/\b80\b/.test(hay)) specs.paperWidthMm = 80;
    specs.interfaceType = /\bETHERNET\b|\bLAN\b/.test(hay) ? "ethernet" : "usb";
  }
  return specs;
}

export function shouldSkipRow(row: InventorySourceRow): string | null {
  const hay = `${row.name} ${row.sku}`;
  if (!row.name.trim()) return "sin nombre";
  if (row.priceCop <= 0) return "sin precio de venta";
  if (NON_CATALOG.some((re) => re.test(hay))) return "fuera de catálogo";
  return null;
}

export function classifyInventoryRow(row: InventorySourceRow): ClassifiedProduct | null {
  if (shouldSkipRow(row)) return null;

  const hay = upper(row.name);
  const brand = inferBrand(row.name, row.sku);
  const category = inferCategory(row.name, row.sku);
  const condition = inferCondition(row.name, row.sku);
  const onHand = Math.max(0, Math.floor(row.stock));
  const specs = buildFilterSpecs(category, hay);
  const prettyName = titleCaseName(row.name);
  const copy = copyFor({
    name: prettyName,
    brand,
    category,
    condition,
    hay,
    specs,
    onHand,
  });
  const slugBase = slugify(prettyName) || slugify(row.sku) || "producto";
  const skuTail = slugify(row.sku).slice(0, 24);
  const slug = slugBase.length >= 8 ? slugBase.slice(0, 80) : `${slugBase}-${skuTail}`.slice(0, 80);

  return {
    slug,
    sku: row.sku.slice(0, 80),
    name: prettyName.slice(0, 180),
    brand,
    category,
    condition,
    price: Math.round(row.priceCop),
    usageProfile: usageFor(category, hay),
    certainty: copy.certainty,
    certaintyProfile: copy.certaintyProfile,
    verdict: copy.verdict,
    variant: copy.variant,
    forWho: copy.forWho,
    notForWho: copy.notForWho,
    specsHighlight: highlight(category, hay, specs, condition),
    filterSpecs: specs,
    image: `/products/${slug}.jpg`,
    onHand,
    supplierOrderable: true,
  };
}

export const STOREFRONT_CATEGORIES: Array<{
  slug: StoreCategory;
  name: string;
  icon: string;
  description: string;
  insight: string;
  coverImage: string;
  coverImageHover: string;
}> = [
  {
    slug: "portatiles",
    name: "Portátiles",
    icon: "Laptop",
    description: "Equipos para trabajar, estudiar o crear. Nuevos, con ficha clara.",
    insight: "RAM y disco primero; la marca después.",
    coverImage: "/categories/portatiles-black.png",
    coverImageHover: "/categories/portatiles-yellow.png",
  },
  {
    slug: "tablets",
    name: "Tablets",
    icon: "Tablet",
    description: "Pantalla táctil para estudio, notas y multimedia.",
    insight: "Pulgadas y memoria antes que la marca.",
    coverImage: "/categories/tablets-black.png",
    coverImageHover: "/categories/tablets-yellow.png",
  },
  {
    slug: "monitores",
    name: "Monitores",
    icon: "MonitorDot",
    description: "Paneles para escritorio: tamaño, Hz y panel con criterio.",
    insight: "Comprá Hz si tu equipo puede moverlos.",
    coverImage: "/categories/monitores-black.png",
    coverImageHover: "/categories/monitores-yellow.png",
  },
  {
    slug: "componentes",
    name: "Componentes",
    icon: "Cpu",
    description: "RAM, SSD, fuentes, gabinetes y upgrades. Compatibilidad primero.",
    insight: "Socket, generación y formato antes de pagar.",
    coverImage: "/categories/componentes-black.png",
    coverImageHover: "/categories/componentes-yellow.png",
  },
  {
    slug: "teclados",
    name: "Teclados",
    icon: "Keyboard",
    description: "Mecánicos, oficina y combos. Layout y conexión claros.",
    insight: "Mecánico hace ruido; membrana no.",
    coverImage: "/categories/teclados-black.png",
    coverImageHover: "/categories/teclados-yellow.png",
  },
  {
    slug: "mouses",
    name: "Mouses",
    icon: "Mouse",
    description: "Oficina o sensor de juego: dos compras distintas.",
    insight: "Cable vs inalámbrico es la primera decisión.",
    coverImage: "/categories/mouses-black.png",
    coverImageHover: "/categories/mouses-yellow.png",
  },
  {
    slug: "audio",
    name: "Audio",
    icon: "Headphones",
    description: "Diademas, parlantes y micrófono para llamadas o ambiente.",
    insight: "Micrófono antes que luces.",
    coverImage: "/categories/audio-black.png",
    coverImageHover: "/categories/audio-yellow.png",
  },
  {
    slug: "webcams",
    name: "Webcams",
    icon: "Camera",
    description: "Cámaras USB para clases, juntas y streaming liviano.",
    insight: "La luz del cuarto manda más que el modelo.",
    coverImage: "/categories/webcams-black.png",
    coverImageHover: "/categories/webcams-yellow.png",
  },
  {
    slug: "impresion",
    name: "Impresión POS",
    icon: "Printer",
    description: "Térmicas de mostrador: ticket, comanda e interfaz de caja.",
    insight: "Es de negocio, no doméstica.",
    coverImage: "/categories/impresion-black.png",
    coverImageHover: "/categories/impresion-yellow.png",
  },
  {
    slug: "energia",
    name: "Energía",
    icon: "PlugZap",
    description: "Reguladores, UPS y multitomas para proteger el puesto.",
    insight: "El VA tiene que cubrir la carga real.",
    coverImage: "/categories/energia-black.png",
    coverImageHover: "/categories/energia-yellow.png",
  },
  {
    slug: "redes",
    name: "Redes",
    icon: "Wifi",
    description: "Adaptadores Ethernet, Wi-Fi y Bluetooth para el equipo que no los trae.",
    insight: "Puerto y versión primero.",
    coverImage: "/categories/redes-black.png",
    coverImageHover: "/categories/redes-yellow.png",
  },
  {
    slug: "accesorios",
    name: "Accesorios",
    icon: "Package",
    description: "Fundas, pads, bases y complementos de setup.",
    insight: "Medí pulgadas y conectores antes de comprar.",
    coverImage: "/categories/accesorios-black.png",
    coverImageHover: "/categories/accesorios-yellow.png",
  },
];

export const CATEGORY_FALLBACK_IMAGES: Record<StoreCategory, string> = {
  portatiles: PHOTO_NOT_FOUND,
  tablets: PHOTO_NOT_FOUND,
  monitores: PHOTO_NOT_FOUND,
  componentes: PHOTO_NOT_FOUND,
  webcams: PHOTO_NOT_FOUND,
  audio: PHOTO_NOT_FOUND,
  mouses: PHOTO_NOT_FOUND,
  teclados: PHOTO_NOT_FOUND,
  impresion: PHOTO_NOT_FOUND,
  accesorios: PHOTO_NOT_FOUND,
  energia: PHOTO_NOT_FOUND,
  redes: PHOTO_NOT_FOUND,
};
