/** Países de Suramérica para checkout. Colombia usa DIVIPOLA completo en /data/colombia-geo.json */

export interface CheckoutCountry {
  code: string;
  name: string;
  flag: string;
  dial: string;
  /** Etiqueta del primer nivel admin (departamento / provincia / estado) */
  regionLabel: string;
  /** Etiqueta del segundo nivel (municipio / ciudad) */
  cityLabel: string;
  /** true → ciudades vienen de JSON local (solo CO) */
  usesColombiaJson?: boolean;
  regions: { name: string; cities?: string[] }[];
}

export const CHECKOUT_COUNTRIES: CheckoutCountry[] = [
  {
    code: "CO",
    name: "Colombia",
    flag: "🇨🇴",
    dial: "+57",
    regionLabel: "Departamento",
    cityLabel: "Municipio",
    usesColombiaJson: true,
    regions: [],
  },
  {
    code: "VE",
    name: "Venezuela",
    flag: "🇻🇪",
    dial: "+58",
    regionLabel: "Estado",
    cityLabel: "Ciudad",
    regions: [
      { name: "Distrito Capital", cities: ["Caracas"] },
      { name: "Miranda", cities: ["Los Teques", "Guarenas", "Guatire"] },
      { name: "Zulia", cities: ["Maracaibo", "Cabimas"] },
      { name: "Carabobo", cities: ["Valencia", "Puerto Cabello"] },
      { name: "Lara", cities: ["Barquisimeto"] },
      { name: "Aragua", cities: ["Maracay"] },
      { name: "Anzoátegui", cities: ["Barcelona", "Puerto La Cruz"] },
      { name: "Táchira", cities: ["San Cristóbal"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "EC",
    name: "Ecuador",
    flag: "🇪🇨",
    dial: "+593",
    regionLabel: "Provincia",
    cityLabel: "Ciudad",
    regions: [
      { name: "Pichincha", cities: ["Quito"] },
      { name: "Guayas", cities: ["Guayaquil", "Durán"] },
      { name: "Azuay", cities: ["Cuenca"] },
      { name: "Manabí", cities: ["Manta", "Portoviejo"] },
      { name: "Tungurahua", cities: ["Ambato"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "PE",
    name: "Perú",
    flag: "🇵🇪",
    dial: "+51",
    regionLabel: "Departamento",
    cityLabel: "Provincia / ciudad",
    regions: [
      { name: "Lima", cities: ["Lima", "Callao"] },
      { name: "Arequipa", cities: ["Arequipa"] },
      { name: "La Libertad", cities: ["Trujillo"] },
      { name: "Cusco", cities: ["Cusco"] },
      { name: "Piura", cities: ["Piura"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "BO",
    name: "Bolivia",
    flag: "🇧🇴",
    dial: "+591",
    regionLabel: "Departamento",
    cityLabel: "Ciudad",
    regions: [
      { name: "La Paz", cities: ["La Paz", "El Alto"] },
      { name: "Santa Cruz", cities: ["Santa Cruz de la Sierra"] },
      { name: "Cochabamba", cities: ["Cochabamba"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "CL",
    name: "Chile",
    flag: "🇨🇱",
    dial: "+56",
    regionLabel: "Región",
    cityLabel: "Comuna / ciudad",
    regions: [
      { name: "Metropolitana", cities: ["Santiago", "Maipú", "Puente Alto"] },
      { name: "Valparaíso", cities: ["Valparaíso", "Viña del Mar"] },
      { name: "Biobío", cities: ["Concepción"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "AR",
    name: "Argentina",
    flag: "🇦🇷",
    dial: "+54",
    regionLabel: "Provincia",
    cityLabel: "Ciudad",
    regions: [
      { name: "CABA", cities: ["Buenos Aires"] },
      { name: "Buenos Aires", cities: ["La Plata", "Mar del Plata"] },
      { name: "Córdoba", cities: ["Córdoba"] },
      { name: "Santa Fe", cities: ["Rosario", "Santa Fe"] },
      { name: "Mendoza", cities: ["Mendoza"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "UY",
    name: "Uruguay",
    flag: "🇺🇾",
    dial: "+598",
    regionLabel: "Departamento",
    cityLabel: "Ciudad",
    regions: [
      { name: "Montevideo", cities: ["Montevideo"] },
      { name: "Canelones", cities: ["Canelones", "Ciudad de la Costa"] },
      { name: "Maldonado", cities: ["Maldonado", "Punta del Este"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "PY",
    name: "Paraguay",
    flag: "🇵🇾",
    dial: "+595",
    regionLabel: "Departamento",
    cityLabel: "Ciudad",
    regions: [
      { name: "Central", cities: ["Asunción", "Luque", "San Lorenzo"] },
      { name: "Alto Paraná", cities: ["Ciudad del Este"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "BR",
    name: "Brasil",
    flag: "🇧🇷",
    dial: "+55",
    regionLabel: "Estado",
    cityLabel: "Ciudad",
    regions: [
      { name: "São Paulo", cities: ["São Paulo", "Campinas"] },
      { name: "Rio de Janeiro", cities: ["Rio de Janeiro"] },
      { name: "Minas Gerais", cities: ["Belo Horizonte"] },
      { name: "Paraná", cities: ["Curitiba"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "GY",
    name: "Guyana",
    flag: "🇬🇾",
    dial: "+592",
    regionLabel: "Región",
    cityLabel: "Ciudad",
    regions: [
      { name: "Demerara-Mahaica", cities: ["Georgetown"] },
      { name: "Otro", cities: [] },
    ],
  },
  {
    code: "SR",
    name: "Surinam",
    flag: "🇸🇷",
    dial: "+597",
    regionLabel: "Distrito",
    cityLabel: "Ciudad",
    regions: [
      { name: "Paramaribo", cities: ["Paramaribo"] },
      { name: "Otro", cities: [] },
    ],
  },
];

export function getCountry(code: string) {
  return CHECKOUT_COUNTRIES.find((c) => c.code === code) ?? CHECKOUT_COUNTRIES[0];
}
