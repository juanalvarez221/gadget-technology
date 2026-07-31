import { z } from "zod";

/**
 * Validation for the admin catalog write surface (categories + products).
 * Pure module: no I/O, safe to import from client and server code.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lowercase kebab-case slug derived from a free-text name. */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Splits a comma-separated textarea/input value into a trimmed string array. */
export function splitList(value: string | undefined | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

const slugField = z
  .string()
  .trim()
  .min(2, "Mínimo 2 caracteres.")
  .max(120, "Máximo 120 caracteres.")
  .regex(SLUG_PATTERN, "Usá minúsculas, números y guiones (sin espacios ni acentos).");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .optional()
    .or(z.literal(""));

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").max(120),
  slug: optionalText(120),
  description: optionalText(2000),
  insight: optionalText(2000),
  icon: optionalText(60),
  coverImage: optionalText(2000),
  coverImageHover: optionalText(2000),
  sortOrder: z.coerce.number().int().min(0).max(10_000).optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema.extend({
  slug: slugField,
});

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const PRODUCT_CONDITIONS = ["new", "refurbished"] as const;
export const PRODUCT_USAGE_PROFILES = [
  "gaming",
  "office",
  "creator",
  "business",
  "general",
] as const;
export const PRODUCT_CERTAINTY = ["alto", "medio", "condicionado"] as const;
export const PRODUCT_VARIANTS = ["standard", "recommended", "anchor"] as const;

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").max(200),
  slug: optionalText(200),
  brand: z.string().trim().min(1, "La marca es obligatoria.").max(120),
  category: slugField,
  priceCop: z.coerce
    .number()
    .int("El precio debe ser un entero en COP.")
    .min(0, "El precio no puede ser negativo.")
    .max(1_000_000_000),
  condition: z.enum(PRODUCT_CONDITIONS),
  usageProfile: z.enum(PRODUCT_USAGE_PROFILES),
  certainty: z.enum(PRODUCT_CERTAINTY),
  certaintyProfile: optionalText(2000),
  verdict: optionalText(2000),
  variant: z.enum(PRODUCT_VARIANTS),
  image: z.string().trim().min(1, "La imagen es obligatoria.").max(2000),
  specsHighlight: optionalText(2000),
  forWho: optionalText(2000),
  notForWho: optionalText(2000),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
