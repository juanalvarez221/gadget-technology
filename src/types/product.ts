export type {
  Certainty,
  Product,
  ProductCondition,
  ProductRelationRef,
  UsageProfile,
} from "@/data/products";

export type ProductCertainty = import("@/data/products").Certainty;
export type ProductVariant = import("@/data/products").Product["variant"];
export type ProductUsageProfile = import("@/data/products").UsageProfile;
export type ProductCategory = import("@/data/products").Product["category"];
