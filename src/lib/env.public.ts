export function getPublicEnv() {
  return {
    wompiPublicKey: process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY?.trim() || "",
    catalogProvider: (process.env.CATALOG_PROVIDER?.trim() || "seed") as
      | "seed"
      | "postgres",
  };
}
