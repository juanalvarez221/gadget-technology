export type { Certainty, Product } from "@/data/products";

export type ProductCertainty = import("@/data/products").Certainty;
export type ProductVariant = import("@/data/products").Product["variant"];
