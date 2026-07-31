export type {
  Certainty,
  Product,
  ProductRelationRef,
  UsageProfile,
} from "@/data/products";

export type ProductCertainty = import("@/data/products").Certainty;
export type ProductVariant = import("@/data/products").Product["variant"];
export type ProductUsageProfile = import("@/data/products").UsageProfile;
