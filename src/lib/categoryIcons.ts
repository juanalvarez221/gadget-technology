import {
  Laptop,
  MonitorDot,
  Cpu,
  Camera,
  Headphones,
  Mouse,
  Printer,
  type LucideIcon,
} from "lucide-react";

const iconMap: Record<string, LucideIcon> = {
  Laptop,
  MonitorDot,
  Cpu,
  Camera,
  Headphones,
  Mouse,
  Printer,
};

export function getCategoryIcon(iconName: string): LucideIcon {
  return iconMap[iconName] ?? Laptop;
}
