export const brands = [
  "Acer",
  "LG",
  "MSI",
  "Logitech",
  "Unitec",
  "AT",
  "Red Dragon",
  "Kubite",
] as const;

export type Brand = (typeof brands)[number];
