/**
 * Tipo visual del SKU. independiente de la categoría de tienda.
 * Sirve para no mostrar un mouse en un cable ni un SSD en un chasis.
 */

export type VisualType =
  | "laptop"
  | "aio"
  | "tablet"
  | "monitor"
  | "ram-sodimm"
  | "ram-dimm"
  | "ssd-m2"
  | "ssd-sata"
  | "hdd"
  | "gpu"
  | "cpu"
  | "motherboard"
  | "psu"
  | "chassis"
  | "desktop-pc"
  | "cooler-fan"
  | "cooling-pad"
  | "charger"
  | "battery"
  | "cable-ethernet"
  | "cable-hdmi"
  | "cable-displayport"
  | "cable-usb"
  | "adapter-rj45"
  | "adapter-wifi"
  | "adapter-bt"
  | "adapter-video"
  | "enclosure"
  | "mouse"
  | "keyboard"
  | "combo-km"
  | "headset"
  | "speaker"
  | "webcam"
  | "printer"
  | "software"
  | "power-strip"
  | "stand-laptop"
  | "stand-monitor"
  | "thermal-paste"
  | "network-switch"
  | "accessory";

function hay(name: string, brand = "", category = ""): string {
  return `${name} ${brand} ${category}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,;:/()+]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function has(h: string, re: RegExp): boolean {
  return re.test(h);
}

/** True if the name describes a complete assembled desktop, not a single part. */
function isAssembledPc(h: string): boolean {
  if (has(h, /\bPORTATIL\b|\bLAPTOP\b|\bNOTEBOOK\b|\bAIO\b|\bTABLET\b/)) return false;
  const cpu = has(h, /\bRYZEN\b|\bCORE I[3579]\b|\bINTEL\b|\bCPU\b/);
  const storage = has(h, /\bSSD\b|\bSSD\d|\bHDD\b|\bNVME\b/);
  const ram = has(h, /\bRAM\b/);
  const caseWord = has(h, /\bCHASIS\b|\bCAHSIS\b|\bGABINETE\b/);
  if (caseWord && (cpu || storage || ram || has(h, /\bT\.?\s*VIDEO\b|\bRTX\b|\bGTX\b/))) {
    return true;
  }
  if (cpu && storage && ram && !has(h, /\bBOARD\b|\bPROCESADOR\b|\bGRAFICA\b|^RAM\b/)) {
    return true;
  }
  return false;
}

export function inferVisualType(
  name: string,
  category = "",
  brand = ""
): VisualType {
  const h = hay(name, brand, "");

  if (has(h, /\bANTIVIRUS\b|\bKASPERSKY\b|\bLICENCIA\b|\bOFIC+E\b|\bWINDOWS\b|\bOFFICE\b/)) {
    return "software";
  }
  if (has(h, /\bPASTA TERMICA\b|\bTHERMAL PASTE\b|\bARTIC MX/)) return "thermal-paste";
  if (has(h, /\bCOVER\b|\bFUNDA\b|\bPROTECTOR\b|\bMORRAL\b|\bMALETIN\b/)) return "accessory";

  if (has(h, /\bCABLE IMPRESORA\b|\bCABLE USB\b|\bCABLE TREBOL\b|\bCABLE TYPE.?C\b/)) {
    return "cable-usb";
  }
  if (has(h, /\bCABLE DE RED\b|\bCABLE RED\b|\bCAT\s*6|\bC6E\b|\bUTP\b/)) {
    return "cable-ethernet";
  }
  if (has(h, /\bMINI HDMI\b|\bCABLE HDMI\b/) && !has(h, /\bDISPLAY\s*PORT\b|\bVGA\b/)) {
    return "cable-hdmi";
  }
  if (has(h, /\bDISPLAY\s*PORT\b|\bDISPLAYPORT\b/)) return "cable-displayport";
  if (has(h, /\bCABLE HDMI\b/)) return "cable-hdmi";

  if (has(h, /\bHDMI A VGA\b|\bHDMI A DISPLAY\b|\bVGA A HDMI\b|\bCONVERTIDOR\b|\bSWITCH HDMI\b/)) {
    return "adapter-video";
  }
  if (has(h, /\bUSB A RJ45\b|\bTYPE.?C.+\b1000|\bADAPTER.+RJ45\b|\bADAPTADOR DE USB A RJ45\b/)) {
    return "adapter-rj45";
  }
  if (has(h, /\bADAPTADOR BOARD\b/)) return "accessory";
  if (has(h, /\bBOARD\b|\bMOTHERBOARD\b|\bPLACA (MADRE|BASE)\b/)) return "motherboard";
  if (has(h, /\bADAPTADOR WIFI\b|\bDONGLE WIFI\b|\bUSB WIFI\b/)) return "adapter-wifi";
  if (has(h, /\bADAPTADOR BLUET|\bBLUETHO+O|\bBLUETOOTH 5/)) return "adapter-bt";
  if (has(h, /\bADAPTADOR TYPE.?C\b/) && has(h, /\b1000|RJ45|ETHERNET/)) return "adapter-rj45";

  if (has(h, /\bCARGADOR\b|\bCHARGER\b/) && !has(h, /\bCARGA CONTINUA\b/)) return "charger";
  if (has(h, /\bBATERIA\b|\bBATTERY\b/)) return "battery";

  if (has(h, /\bBASE.+\bREFRIG|\bCOOLER PAD\b|\bBASE BRJ|\bBASE REFRIGER/)) return "cooling-pad";
  if (has(h, /\bSOPORTE.+\bPORTATIL|\bBASE LAPTOP\b|\bSTAND.+\bLAPTOP|\bBASE.+\bALUMINIO/)) {
    return "stand-laptop";
  }
  if (has(h, /\bBASE.+\bMONITOR|\bBRAZO\b|\bSOPORTE.+\bMONITOR|\bSTAND JYR/)) {
    return "stand-monitor";
  }
  if (has(h, /\bACRILICO\b/)) return "accessory";

  if (has(h, /\bCAJA EXTERNA\b|\bENCLOSURE\b|\bDISCO EXTERNO\b/)) return "enclosure";

  if (has(h, /\bMULTITOMA\b|\bREGULADOR\b|\bESTABILIZADOR\b|\bUPS\b|\bSUPRESOR\b/)) {
    return "power-strip";
  }
  if (has(h, /\bSWITCH\b/) && has(h, /\bTP.?LINK\b|\bPUERTOS\b|\bBASE 1000\b/)) {
    return "network-switch";
  }

  if (has(h, /\bWEBCAM\b|\bCAMARA WEB\b|\bCAMARA BRIO\b|\bCAMARA C270\b|\bSTREAMCAM\b|\bLIFECAM\b|\bKIYO\b/)) {
    return "webcam";
  }
  if (has(h, /\bIMPRESORA\b|\bIMPRESORS\b|\bTERMICA POS\b|\bXPRINTER\b|\bBIXOLON\b|\bEPSON TM\b|\bZEBRA\b|\bRONGTA\b/)) {
    return "printer";
  }
  if (has(h, /\bDIADEMA\b|\bAURICULAR\b|\bAUDIFONO\b|\bHEADSET\b|\bBLACKSHARK\b|\bBARRACUDA\b/)) {
    return "headset";
  }
  if (has(h, /\bPARLANTE\b|\bSPEAKER\b|\bSOUNDBAR\b|\bBOMBOX\b|\bPARTYBOX\b/)) return "speaker";
  if (has(h, /\bCOMBO\b/) && has(h, /\bTECLADO\b|\bMOUSE\b|\b4 EN 1\b/)) return "combo-km";
  if (has(h, /\bTECLADO\b|\bKEYBOARD\b/) && !has(h, /\bPROTECTOR\b/)) return "keyboard";
  if (has(h, /\bMOUSE\b|\bRATON\b/) && !has(h, /\bPAD MOUSE\b|\bMOUSEPAD\b/)) return "mouse";

  if (has(h, /\bTABLET\b|\bIPAD\b|\bGALAXY TAB\b|\bMATEPAD\b|\bGALAXI TAB\b/)) return "tablet";
  if (has(h, /\bMONITOR\b|\bNONITOR\b|\bMO NITOR\b/) && !has(h, /\bCARGADOR\b|\bBASE\b|\bSOPORTE\b|\bPANTALLA ASUS\b/)) {
    return "monitor";
  }
  if (has(h, /\bAIO\b|\bALL IN ONE\b|\bTODO EN UNO\b/)) return "aio";

  if (has(h, /^RAM\b|\bRAM X\b|\bMEMORIA RAM\b|\bSODIMM\b/) && !isAssembledPc(h)) {
    return has(h, /\bPORTATIL\b|\bSODIMM\b|\bDDR3\b/) ? "ram-sodimm" : "ram-dimm";
  }

  if (isAssembledPc(h)) return "desktop-pc";
  if (has(h, /\bCHASIS\b|\bCAHSIS\b|\bGABINETE\b/)) return "chassis";
  if (has(h, /\bFUENTE\b|\bPSU\b|\b80 PLUS\b|\b80\+/) && !has(h, /\bPORTATIL\b/)) return "psu";
  if (has(h, /\bGRAFICA\b|\bGTX\b|\bRTX\b|\bTARJETA (DE )?VIDEO\b/) && !has(h, /\bPORTATIL\b|\bCHASIS\b|\bCPU\b/)) {
    return "gpu";
  }
  if (has(h, /\bPROCESADOR\b/) || (has(h, /\bRYZEN [3579]\b|\bCORE I[3579]\b/) && !has(h, /\bSSD\b|\bRAM\b|\bPORTATIL\b|\bBOARD\b/))) {
    return "cpu";
  }
  if (has(h, /\bCOOLER RGB\b|\bVENTILADOR\b|\bDISIPADOR\b|\bFAN \b|\bLC-120\b/)) return "cooler-fan";

  if (has(h, /\bNVME\b|\bM\.?2\b/) && has(h, /\bSSD\b/) && !isAssembledPc(h)) return "ssd-m2";
  if (has(h, /\bSSD\b/) && !has(h, /\bPORTATIL\b|\bCHASIS\b|\bCPU\b|\bRAM\b/) && !isAssembledPc(h)) {
    return has(h, /\bSATA\b|2\.5/) ? "ssd-sata" : "ssd-m2";
  }
  if (has(h, /\bHDD\b|\bDISCO MECANICO\b|\bDISCO DURO\b/) && !has(h, /\bEXTERNO\b/)) return "hdd";

  if (has(h, /\bPANTALLA\b/) && !has(h, /\bAIO\b|\bPORTATIL\b|\bMONITOR\b|\bTACTIL\b/)) {
    return "accessory";
  }

  if (
    has(
      h,
      /\bPORTATIL\b|\bLAPTOP\b|\bNOTEBOOK\b|\bTHINKPAD\b|\bTHINPAD\b|\bTHINPAK\b|\bTHINPAPAD\b|\bIDEAPAD\b|\bVICTUS\b|\bPAVILION\b|\bELITEBOOK\b|\bLATITUDE\b|\bVIVOBOOK\b|\bLOQ\b|\bNITRO\b|\bKATANA\b|\bCYBORG\b|\bCIBORG\b|\bENVY\b|\bPREDATOR\b|\bHELIOS\b|\bZEPHYRUS\b|\bSTRIX\b|\bMACBOOK\b|\bSURFACE GO\b|\bSORFACE\b/
    )
  ) {
    return "laptop";
  }
  if (has(h, /\bCONTROLADORA\b|\bTIMON\b|\bHUB USB\b|\bPAD MOUSE\b|\bMOUSEPAD\b/)) {
    return "accessory";
  }

  switch (category) {
    case "portatiles":
      return "laptop";
    case "tablets":
      return "tablet";
    case "monitores":
      return "monitor";
    case "webcams":
      return "webcam";
    case "mouses":
      return "mouse";
    case "teclados":
      return "keyboard";
    case "audio":
      return "headset";
    case "impresion":
      return "printer";
    case "energia":
      return "power-strip";
    case "redes":
      return "adapter-wifi";
    case "componentes":
      return "ssd-m2";
    default:
      return "accessory";
  }
}

export const VISUAL_TYPE_FILE: Record<VisualType, string> = {
  laptop: "/products/types/laptop.jpg",
  aio: "/products/types/aio.jpg",
  tablet: "/products/types/tablet.jpg",
  monitor: "/products/types/monitor.jpg",
  "ram-sodimm": "/products/types/ram-sodimm.jpg",
  "ram-dimm": "/products/types/ram-dimm.jpg",
  "ssd-m2": "/products/types/ssd-m2.jpg",
  "ssd-sata": "/products/types/ssd-sata.jpg",
  hdd: "/products/types/hdd.jpg",
  gpu: "/products/types/gpu.jpg",
  cpu: "/products/types/cpu.jpg",
  motherboard: "/products/types/motherboard.jpg",
  psu: "/products/types/psu.jpg",
  chassis: "/products/types/chassis.jpg",
  "desktop-pc": "/products/types/desktop-pc.jpg",
  "cooler-fan": "/products/types/cooler-fan.jpg",
  "cooling-pad": "/products/types/cooling-pad.jpg",
  charger: "/products/types/charger.jpg",
  battery: "/products/types/battery.jpg",
  "cable-ethernet": "/products/types/cable-ethernet.jpg",
  "cable-hdmi": "/products/types/cable-hdmi.jpg",
  "cable-displayport": "/products/types/cable-displayport.jpg",
  "cable-usb": "/products/types/cable-usb.jpg",
  "adapter-rj45": "/products/types/adapter-rj45.jpg",
  "adapter-wifi": "/products/types/adapter-wifi.jpg",
  "adapter-bt": "/products/types/adapter-bt.jpg",
  "adapter-video": "/products/types/adapter-video.jpg",
  enclosure: "/products/types/enclosure.jpg",
  mouse: "/products/types/mouse.jpg",
  keyboard: "/products/types/keyboard.jpg",
  "combo-km": "/products/types/combo-km.jpg",
  headset: "/products/types/headset.jpg",
  speaker: "/products/types/speaker.jpg",
  webcam: "/products/types/webcam.jpg",
  printer: "/products/types/printer.jpg",
  software: "/products/types/software.jpg",
  "power-strip": "/products/types/power-strip.jpg",
  "stand-laptop": "/products/types/stand-laptop.jpg",
  "stand-monitor": "/products/types/stand-monitor.jpg",
  "thermal-paste": "/products/types/thermal-paste.jpg",
  "network-switch": "/products/types/network-switch.jpg",
  accessory: "/products/types/accessory.jpg",
};

export interface ImagePickInput {
  slug: string;
  name: string;
  brand: string;
  category: string;
  sku?: string | null;
}

function addGtin(found: Set<string>, digits: string) {
  if (!/^\d{8,14}$/.test(digits)) return;
  if (digits.length >= 12) found.add(digits);
  if (digits.length === 11) {
    found.add(digits);
    found.add(`0${digits}`);
    found.add(`00${digits}`);
  }
  if (digits.length === 12) found.add(`0${digits}`);
}

/** GTIN/EAN/UPC embebido en SKU, nombre o slug. Incluye UPC de 11 dígitos con padding. */
export function extractGtins(product: {
  sku?: string | null;
  name?: string;
  slug?: string;
}): string[] {
  const found = new Set<string>();
  for (const raw of [product.sku, product.name, product.slug]) {
    const s = String(raw ?? "").replace(/\s+/g, "");
    if (/^\d{8,14}$/.test(s)) addGtin(found, s);
    for (const m of s.match(/\d{11,14}/g) ?? []) addGtin(found, m);
  }
  return [...found];
}

const MODEL_RULES: Array<{ re: RegExp; file: string }> = [
  { re: /\bg203\b/i, file: "/products/logitech-g203.jpg" },
  { re: /\bg305\b/i, file: "/products/mouse-g305-logitech.jpg" },
  { re: /\bm90\b/i, file: "/products/logitech-m90.jpg" },
  { re: /\bm170\b/i, file: "/products/logitech-m170.jpg" },
  { re: /\bm185\b/i, file: "/products/logitech-m185.jpg" },
  { re: /\bm196\b/i, file: "/products/logitech-m196.jpg" },
  { re: /\bm575s?\b/i, file: "/products/logitech-m575.jpg" },
  { re: /\bmk120\b/i, file: "/products/logitech-mk120.jpg" },
  { re: /\bmk220\b/i, file: "/products/logitech-mk220.jpg" },
  { re: /\bmk270\b/i, file: "/products/logitech-mk270.jpg" },
  { re: /\bmk295\b/i, file: "/products/logitech-mk220.jpg" },
  { re: /\bkaspersky\b/i, file: "/products/kaspersky-antivirus.jpg" },
  { re: /\bdefender pro\b/i, file: "/products/xpg-defender-pro.jpg" },
  { re: /\bnr600\b/i, file: "/products/cooler-master-nr600.jpg" },
  { re: /\bg502\b/i, file: "/products/logitech-g502-x.jpg" },
  { re: /\bmx master 3/i, file: "/products/logitech-mx-master-3s.jpg" },
  { re: /\bm280\b/i, file: "/products/logitech-m280.jpg" },
  { re: /\bsignature m650\b/i, file: "/products/logitech-signature-m650.jpg" },
  { re: /\bg pro x superlight|\bg-pro-x-superlight/i, file: "/products/logitech-g-pro-x-superlight.jpg" },
  { re: /\bviper v2\b/i, file: "/products/razer-viper-v2-pro.jpg" },
  { re: /\bdeathadder v3\b/i, file: "/products/razer-deathadder-v3.jpg" },
  { re: /\bpulsefire haste\b/i, file: "/products/hyperx-pulsefire-haste-2.jpg" },
  { re: /\bm711\b/i, file: "/products/red-dragon-m711.jpg" },
  { re: /\bcentrophorus\b/i, file: "/products/red-dragon-centrophorus.jpg" },
  { re: /\bsculpt ergonomic\b/i, file: "/products/microsoft-sculpt-ergonomic-mouse.jpg" },
  { re: /\bc270\b/i, file: "/products/logitech-c270.jpg" },
  { re: /\bc920/i, file: "/products/logitech-c920s-pro.jpg" },
  { re: /\bc922\b/i, file: "/products/logitech-c922-pro.jpg" },
  { re: /\bc505/i, file: "/products/logitech-c505e.jpg" },
  { re: /\bbrio 101\b|\bbrio 100\b/i, file: "/products/logitech-brio-101.jpg" },
  { re: /\bbrio 4k|\bbrio mx\b/i, file: "/products/logitech-brio-4k.jpg" },
  { re: /\bstreamcam\b/i, file: "/products/logitech-streamcam.jpg" },
  { re: /\bkiyo\b/i, file: "/products/razer-kiyo-x.jpg" },
  { re: /\blifecam\b/i, file: "/products/microsoft-lifecam-hd-3000.jpg" },
  { re: /\bwb3023\b/i, file: "/products/dell-wb3023.jpg" },
  { re: /\bg332\b/i, file: "/products/logitech-g332.jpg" },
  { re: /\bg733\b/i, file: "/products/logitech-g733.jpg" },
  { re: /\bzone wired\b/i, file: "/products/logitech-zone-wired.jpg" },
  { re: /\bh390\b/i, file: "/products/logitech-h390-bulk.jpg" },
  { re: /\bcloud iii\b|\bcloud 3\b/i, file: "/products/hyperx-cloud-iii.jpg" },
  { re: /\bcloud stinger\b/i, file: "/products/hyperx-cloud-stinger-2.jpg" },
  { re: /\bblackshark\b/i, file: "/products/razer-blackshark-v2-x.jpg" },
  { re: /\bbarracuda\b/i, file: "/products/razer-barracuda-x.jpg" },
  { re: /\bmodern usb headset\b/i, file: "/products/microsoft-modern-usb-headset.jpg" },
  { re: /\bvictus\b/i, file: "/products/hp-victus-15-fa1.jpg" },
  { re: /\belitebook|\b840\b.*\bhp\b|\bhp\b.*\b840\b/i, file: "/products/hp-elitebook-840-g8-refurb.jpg" },
  { re: /\benvy x360\b/i, file: "/products/hp-envy-x360-14.jpg" },
  { re: /\bpavilion\b/i, file: "/products/hp-pavilion-15-eg.jpg" },
  { re: /\blatitude 5420\b/i, file: "/products/dell-latitude-5420-refurb.jpg" },
  { re: /\blatitude\b/i, file: "/products/dell-latitude-5420-refurb.jpg" },
  { re: /\bg15\b/i, file: "/products/dell-g15-5530.jpg" },
  { re: /\binspiron\b/i, file: "/products/dell-inspiron-14-5430.jpg" },
  { re: /\bthinkpad t14\b/i, file: "/products/lenovo-thinkpad-t14-refurb.jpg" },
  { re: /\bthinkpad e14\b|\bthinpad\b|\bthinpak\b|\bthinpapad\b/i, file: "/products/lenovo-thinkpad-e14-gen5.jpg" },
  { re: /\bthinkpad\b/i, file: "/products/lenovo-thinkpad-e14-gen5.jpg" },
  { re: /\bloq\b/i, file: "/products/lenovo-loq-15irh8.jpg" },
  { re: /\bideapad\b|\byoga\b/i, file: "/products/lenovo-ideapad-3-15.jpg" },
  { re: /\brog\b|\bzephyrus\b|\bstrix\b/i, file: "/products/asus-rog-zephyrus-g14.jpg" },
  { re: /\bportatil.+\btuf\b|\btuf\b.+(ryzen|rtx|portatil|laptop|f15|a15|fa506)/i, file: "/products/asus-tuf-gaming-f15.jpg" },
  { re: /\bmonitor.+\btuf\b|\btuf\b.+(monitor|vg27|144hz|165hz)/i, file: "/products/asus-tuf-vg27aq.jpg" },
  { re: /\bvivobook\b/i, file: "/products/asus-vivobook-16-x1605.jpg" },
  { re: /\bnitro\b/i, file: "/products/acer-nitro-5-an515.jpg" },
  { re: /\bpredator\b|\bhelios\b/i, file: "/products/acer-predator-helios-300-2.jpg" },
  { re: /\baspire\b/i, file: "/products/acer-aspire-5-a515.jpg" },
  { re: /\bcyborg\b|\bciborg\b/i, file: "/products/msi-cyborg-15-a12.jpg" },
  { re: /\bkatana\b/i, file: "/products/msi-katana-15-b13v.jpg" },
  { re: /\bsurface\b|\bsorface\b/i, file: "/products/microsoft-surface-go-4.jpg" },
  { re: /\bipad air\b/i, file: "/products/apple-ipad-air-m2.jpg" },
  { re: /\bipad\b/i, file: "/products/apple-ipad-10-gen.jpg" },
  { re: /\btab a9\+|galaxy tab a9 plus|galaxi tam 9|galaxi tab 11/i, file: "/products/samsung-galaxy-tab-a9-plus.jpg" },
  { re: /\btab a9\b/i, file: "/products/samsung-galaxy-tab-a9-plus.jpg" },
  { re: /\btab s9 fe\b/i, file: "/products/samsung-galaxy-tab-s9-fe.jpg" },
  { re: /\btab s9\b/i, file: "/products/samsung-galaxy-tab-s9.jpg" },
  { re: /\blenovo tab p12\b|\btb336fu\b/i, file: "/products/lenovo-tab-p12.jpg" },
  { re: /\bmatepad\b/i, file: "/products/huawei-matepad-11-5.jpg" },
  { re: /\bxiaomi pad\b|\bpad 6\b/i, file: "/products/xiaomi-pad-6.jpg" },
  { re: /\bfire max\b/i, file: "/products/amazon-fire-max-11.jpg" },
  { re: /\b27ul500\b/i, file: "/products/lg-27ul500-refurb.jpg" },
  { re: /\b24mr400\b|\b24mr\b/i, file: "/products/lg-24mr400.jpg" },
  { re: /\b27mp400\b/i, file: "/products/lg-27mp400.jpg" },
  { re: /\b27gn800\b/i, file: "/products/lg-ultragear-27gn800.jpg" },
  { re: /\b32gn650\b/i, file: "/products/lg-ultragear-32gn650.jpg" },
  { re: /\b45gr95\b/i, file: "/products/lg-ultragear-45gr95qe.jpg" },
  { re: /\bvg27aq\b/i, file: "/products/asus-tuf-vg27aq.jpg" },
  { re: /\bodyssey g5\b/i, file: "/products/samsung-odyssey-g5-27.jpg" },
  { re: /\bm5 smart\b/i, file: "/products/samsung-m5-smart-27.jpg" },
  { re: /\bu2415\b/i, file: "/products/dell-u2415-refurb.jpg" },
  { re: /\bp2422\b/i, file: "/products/dell-p2422h.jpg" },
  { re: /\bs2722qc\b/i, file: "/products/dell-s2722qc.jpg" },
  { re: /\bgw2480\b/i, file: "/products/benq-gw2480.jpg" },
  { re: /\bex2780\b/i, file: "/products/benq-ex2780q.jpg" },
  { re: /\bg274qpf\b/i, file: "/products/msi-g274qpf.jpg" },
  { re: /\bkingston nv2\b/i, file: "/products/kingston-nv2-1tb.jpg" },
  { re: /\b990 pro\b/i, file: "/products/samsung-990-pro-1tb.jpg" },
  { re: /\brtx 4070\b/i, file: "/products/asus-dual-rtx-4070.jpg" },
  { re: /\brtx 4060 ti\b/i, file: "/products/msi-rtx-4060-ti-ventus.jpg" },
  { re: /\brtx 4060\b/i, file: "/products/gigabyte-rtx-4060-windforce.jpg" },
  { re: /\brtx 3050\b/i, file: "/products/msi-rtx-3050.jpg" },
  { re: /\bgtx 1650\b/i, file: "/products/msi-gtx-1650.jpg" },
  { re: /\bb760m\b/i, file: "/products/gigabyte-b760m-ds3h.jpg" },
  { re: /\bb650m\b/i, file: "/products/msi-b650m-gaming-wifi.jpg" },
  { re: /\brm750\b/i, file: "/products/corsair-rm750e.jpg" },
  { re: /\bcv550\b/i, file: "/products/corsair-cv550.jpg" },
  { re: /\bmwe 650\b/i, file: "/products/cooler-master-mwe-650.jpg" },
  { re: /\bxprinter\b|\bxp-n160\b/i, file: "/products/xprinter-xp-n160ii.jpg" },
  { re: /\bcitizen ct-?s310/i, file: "/products/citizen-ct-s310ii.jpg" },
  { re: /\btm-t88/i, file: "/products/epson-tm-t88vii.jpg" },
  { re: /\btm-t20/i, file: "/products/epson-tm-t20iii.jpg" },
  { re: /\btm-m30/i, file: "/products/epson-tm-m30ii.jpg" },
  { re: /\bzd220\b/i, file: "/products/zebra-zd220.jpg" },
  { re: /\bsrp-330/i, file: "/products/bixolon-srp-330ii.jpg" },
];

function fileExists(rel: string, files: Set<string>): boolean {
  const name = rel.replace(/^\/products\//, "").replace(/\\/g, "/").toLowerCase();
  return files.has(name);
}

function normalizeProductFile(rel: string): string {
  const withoutQuery = rel.split(/[?#]/, 1)[0] ?? rel;
  return withoutQuery.replace(/^\/products\//, "").replace(/\\/g, "/").toLowerCase();
}

/** Placeholder único cuando no hay packshot oficial confirmado. */
export const PHOTO_NOT_FOUND = "/products/foto-no-encontrada.jpg";

export function isSharedCatalogImage(rel: string): boolean {
  const name = normalizeProductFile(rel);
  return (
    name.startsWith("types/") ||
    name === "foto-no-encontrada.jpg" ||
    name === "placeholder.jpg"
  );
}

function modelRuleCompatible(visual: VisualType, blob: string, file: string): boolean {
  if (visual === "laptop" && /tuf/i.test(blob) && /monitor/i.test(blob)) return false;
  if (visual === "monitor" && /tuf/i.test(blob) && /portatil|laptop/i.test(blob)) return false;
  if (visual === "laptop" && file.includes("asus-tuf-vg27")) return false;
  if (visual === "monitor" && /asus-tuf-gaming-f15|asus-tuf-a15/.test(file)) return false;
  return true;
}

function modelMatchScore(
  product: ImagePickInput & { onHand?: number },
  rule: { re: RegExp; file: string }
): number {
  const blob = `${product.name} ${product.brand} ${product.slug}`;
  const match = blob.match(rule.re);
  if (!match) return 0;
  let score = match[0].length * 10;
  const stem = rule.file.replace(/^\/products\//, "").replace(/\.jpg$/i, "");
  for (const token of stem.split(/[-_]/)) {
    if (token.length < 3) continue;
    if (new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(blob)) {
      score += 8;
    }
  }
  if ((product.onHand ?? 0) > 0) score += 4;
  return score;
}

/**
 * Packshot confirmado para un SKU aislado: GTIN o archivo del slug.
 * Sin fotos de tipo/marca compartidas. El resto es “Foto no encontrada”.
 */
export function pickProductImage(
  product: ImagePickInput,
  localFiles: Iterable<string>
): string {
  const files = new Set(
    [...localFiles].map((f) => f.replace(/\\/g, "/").toLowerCase())
  );
  for (const gtin of extractGtins(product)) {
    const gtinFile = `gtin/${gtin}.jpg`;
    if (files.has(gtinFile)) return `/products/${gtinFile}`;
  }
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    const slugFile = `${product.slug}.${ext}`;
    if (files.has(slugFile.toLowerCase()) && !isSharedCatalogImage(slugFile)) {
      return `/products/${slugFile}`;
    }
  }
  return PHOTO_NOT_FOUND;
}

export interface UniqueImageAssignment {
  bySlug: Map<string, string>;
  uniqueOfficial: number;
  placeholder: number;
}

/**
 * Una foto oficial por SKU. Si el archivo ya está tomado o el modelo no es seguro,
 * el producto queda en PHOTO_NOT_FOUND (el placeholder sí puede repetirse).
 */
export function assignUniqueProductImages(
  products: Array<ImagePickInput & { onHand?: number }>,
  localFiles: Iterable<string>
): UniqueImageAssignment {
  const files = new Set(
    [...localFiles].map((f) => f.replace(/\\/g, "/").toLowerCase())
  );
  const used = new Set<string>();
  const bySlug = new Map<string, string>();

  const claim = (slug: string, rel: string): boolean => {
    const key = normalizeProductFile(rel);
    if (!fileExists(rel, files) || isSharedCatalogImage(rel) || used.has(key)) return false;
    used.add(key);
    bySlug.set(slug, rel.startsWith("/products/") ? rel : `/products/${rel}`);
    return true;
  };

  const pending = [...products];

  pending.sort((a, b) => (b.onHand ?? 0) - (a.onHand ?? 0));
  for (const p of pending) {
    if (bySlug.has(p.slug)) continue;
    for (const gtin of extractGtins(p)) {
      if (claim(p.slug, `/products/gtin/${gtin}.jpg`)) break;
    }
  }

  for (const p of pending) {
    if (bySlug.has(p.slug)) continue;
    for (const ext of ["jpg", "jpeg", "png", "webp"]) {
      if (claim(p.slug, `/products/${p.slug}.${ext}`)) break;
    }
  }

  const contests: Array<{ slug: string; file: string; score: number }> = [];
  for (const p of pending) {
    if (bySlug.has(p.slug)) continue;
    const visual = inferVisualType(p.name, p.category, p.brand);
    const blob = `${p.name} ${p.brand} ${p.slug}`;
    for (const rule of MODEL_RULES) {
      if (!rule.re.test(blob) || !modelRuleCompatible(visual, blob, rule.file)) continue;
      const score = modelMatchScore(p, rule);
      if (score <= 0) continue;
      contests.push({ slug: p.slug, file: rule.file, score });
    }
  }
  contests.sort((a, b) => b.score - a.score);
  for (const row of contests) {
    if (bySlug.has(row.slug)) continue;
    claim(row.slug, row.file);
  }

  for (const p of products) {
    if (!bySlug.has(p.slug)) bySlug.set(p.slug, PHOTO_NOT_FOUND);
  }

  let uniqueOfficial = 0;
  let placeholder = 0;
  for (const img of bySlug.values()) {
    if (img === PHOTO_NOT_FOUND) placeholder += 1;
    else uniqueOfficial += 1;
  }

  return { bySlug, uniqueOfficial, placeholder };
}
