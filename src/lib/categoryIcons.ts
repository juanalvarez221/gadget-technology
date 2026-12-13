import {
  Laptop,
  MonitorDot,
  Cpu,
  Camera,
  Headphones,
  Mouse,
  Printer,
  Tablet,
  RefreshCw,
  Keyboard,
  PlugZap,
  Wifi,
  Package,
  type LucideIcon,
} from "lucide-react";

/** Curated icons for store categories. admin picks from this set. */
export const CATEGORY_ICON_OPTIONS = [
  { id: "Laptop", label: "Portátil", Icon: Laptop },
  { id: "Tablet", label: "Tablet", Icon: Tablet },
  { id: "RefreshCw", label: "Reacondicionado", Icon: RefreshCw },
  { id: "MonitorDot", label: "Monitor", Icon: MonitorDot },
  { id: "Cpu", label: "Componente", Icon: Cpu },
  { id: "Camera", label: "Cámara", Icon: Camera },
  { id: "Headphones", label: "Audio", Icon: Headphones },
  { id: "Mouse", label: "Mouse", Icon: Mouse },
  { id: "Keyboard", label: "Teclado", Icon: Keyboard },
  { id: "Printer", label: "Impresión", Icon: Printer },
  { id: "PlugZap", label: "Energía", Icon: PlugZap },
  { id: "Wifi", label: "Redes", Icon: Wifi },
  { id: "Package", label: "Accesorio", Icon: Package },
] as const;

const iconMap: Record<string, LucideIcon> = Object.fromEntries(
  CATEGORY_ICON_OPTIONS.map(({ id, Icon }) => [id, Icon])
);

export function getCategoryIcon(iconName: string): LucideIcon {
  return iconMap[iconName] ?? Laptop;
}

export type CategoryIconId = (typeof CATEGORY_ICON_OPTIONS)[number]["id"];
