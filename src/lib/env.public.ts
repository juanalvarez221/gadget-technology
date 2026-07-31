export function getPublicEnv() {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
    wompiPublicKey: process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY?.trim() || "",
    catalogProvider: (process.env.CATALOG_PROVIDER?.trim() || "seed") as
      | "seed"
      | "supabase",
  };
}
