export const brands = [
  "Acer",
  "Lenovo",
  "LG",
  "Logitech",
  "Redragon",
  "Keychron",
  "EVGA",
  "Epson",
  "MSI",
  "Cooler Master",
  "APC",
  "Nintendo",
  "Gadget",
] as const;

export type Brand = (typeof brands)[number];
