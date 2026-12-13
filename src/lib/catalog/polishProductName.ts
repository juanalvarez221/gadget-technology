/** Correcciones de inventario Eleventa → nombre comercial. */

const REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bBluetohh\b/gi, "Bluetooth"],
  [/\bBluethoo\b/gi, "Bluetooth"],
  [/\bBluetooh\b/gi, "Bluetooth"],
  [/\bBluethooth\b/gi, "Bluetooth"],
  [/\bThinpapad\b/gi, "ThinkPad"],
  [/\bThinpad\b/gi, "ThinkPad"],
  [/\bThinpak\b/gi, "ThinkPad"],
  [/\bThinkpak\b/gi, "ThinkPad"],
  [/\bGalaxi\b/gi, "Galaxy"],
  [/\bCaragdor\b/gi, "Cargador"],
  [/\bCahsis\b/gi, "Chasis"],
  [/\bWiffi\b/gi, "Wi-Fi"],
  [/\bOficce\b/gi, "Office"],
  [/\bNonitor\b/gi, "Monitor"],
  [/\bMO\s*Nitor\b/gi, "Monitor"],
  [/\bImpresors\b/gi, "Impresora"],
  [/\bAdptador\b/gi, "Adaptador"],
  [/\bSorface\b/gi, "Surface"],
  [/\bCiborg\b/gi, "Cyborg"],
  [/\bAlambrico\b/gi, "Alámbrico"],
  [/\bInalambricos\b/gi, "Inalámbricos"],
  [/\bInalambrico\b/gi, "Inalámbrico"],
  [/\bPortatilx\b/gi, "Portátil"],
  [/\bPortatil(?=[A-Za-z])/gi, "Portátil "],
  [/\bPortatiles\b/gi, "Portátiles"],
  [/\bPortatil\b/gi, "Portátil"],
  [/\bTactil\b/gi, "Táctil"],
  [/\bGrafica\b/gi, "Gráfica"],
  [/\bNvia\b/gi, "NVIDIA"],
  [/\bCou Ryzen\b/gi, "CPU Ryzen"],
  [/\bComo Teclado\b/gi, "Combo Teclado"],
  [/\bBord\b/gi, "Board"],
  [/\bDispley\s*Port\b/gi, "DisplayPort"],
  [/\bTpo C\b/gi, "Tipo C"],
  [/\bExperbook\b/gi, "ExpertBook"],
  [/\bde RM\b/gi, "de RAM"],
  [/\bTermica\b/gi, "Térmica"],
  [/\bBateria\b/gi, "Batería"],
  [/\bAcrilico\b/gi, "Acrílico"],
  [/\bSSD(\d)/gi, "SSD $1"],
  [/\bRAM(\d)/gi, "RAM $1"],
  [/\bHDD(\d)/gi, "HDD $1"],
];

const ACRONYMS = new Set([
  "ram",
  "ssd",
  "hdd",
  "nvme",
  "ddr3",
  "ddr4",
  "ddr5",
  "usb",
  "usb-c",
  "rgb",
  "atx",
  "itx",
  "ips",
  "fhd",
  "qhd",
  "uhd",
  "oled",
  "led",
  "aio",
  "cpu",
  "gpu",
  "psu",
  "pos",
  "wifi",
  "hdmi",
  "vga",
  "rj45",
  "gb",
  "tb",
  "hz",
  "hp",
  "lg",
  "msi",
  "pc",
]);

const PARTICLES = new Set(["de", "en", "para", "con", "y", "a", "o", "del", "la", "el", "los", "las"]);

function titleToken(token: string, index: number): string {
  const bare = token.replace(/[^A-Za-z0-9-]/g, "").toLowerCase();
  if (ACRONYMS.has(bare)) return token.toUpperCase();
  if (/^(wi-fi|nvidia|thinkpad|bluetooth)$/i.test(token)) {
    if (/^wi-fi$/i.test(token)) return "Wi-Fi";
    if (/^nvidia$/i.test(token)) return "NVIDIA";
    if (/^thinkpad$/i.test(token)) return "ThinkPad";
    return "Bluetooth";
  }
  if (/^\d/.test(token)) return token;
  const lower = token.toLowerCase();
  if (index > 0 && PARTICLES.has(lower)) return lower;
  if (token === token.toUpperCase() && token.length <= 4 && /[A-Z]/.test(token)) return token;
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

/** Nombre de vitrina: ortografía corregida, sin inventar el modelo. */
export function polishProductName(name: string): string {
  let s = name.replace(/\s+/g, " ").trim();
  if (!s) return s;
  if (/^\d{8,14}$/.test(s.replace(/\s/g, ""))) return s;
  for (const [re, to] of REPLACEMENTS) s = s.replace(re, to);
  s = s.replace(/\s+/g, " ").trim();
  s = s
    .split(" ")
    .map((token, i) => titleToken(token, i))
    .join(" ")
    .replace(/\s+,/g, ",")
    .replace(/\bX\b/g, "x")
    .replace(/^x /i, "")
    .trim();
  return s;
}

const SUPPLIER_LINES = [
  /Hoy no hay unidades en bodega:[^.]*\.?/gi,
  /Hay unidades en bodega:[^.]*\.?/gi,
  /al confirmar el pedido lo solicitamos al proveedor[^.]*\.?/gi,
  /despacho nacional sin esperar proveedor\.?/gi,
  /\b[Bb]ajo pedido\b/g,
  /\s*Hoy no\s*\.?$/g,
];

export function polishCustomerCopy(text: string, displayName?: string, previousName?: string): string {
  let s = text;
  if (displayName && previousName && previousName !== displayName) {
    s = s.split(previousName).join(displayName);
  }
  for (const re of SUPPLIER_LINES) s = s.replace(re, "");
  s = s.replace(/\bno lo vendas como\b/gi, "no sirve como");
  return s.replace(/\s{2,}/g, " ").replace(/\s+\./g, ".").replace(/\s+$/g, "").trim();
}

export function polishVerdict(text: string, displayName?: string, previousName?: string): string {
  let s = polishCustomerCopy(text, displayName, previousName);
  if (!s) return "Envío a todo el país.";
  if (!/env[ií]o a todo el pa[ií]s/i.test(s)) {
    s = `${s.replace(/\.$/, "")}. Envío a todo el país.`;
  }
  return s;
}
