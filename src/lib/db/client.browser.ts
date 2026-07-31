import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env.public";
import type { Database } from "@/lib/db/database.types";

let browserClient: SupabaseClient<Database> | null = null;

/** Anon key browser client. Never receives the service role key. */
export function getSupabaseBrowser(): SupabaseClient<Database> {
  if (browserClient) return browserClient;
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  browserClient = createClient<Database>(supabaseUrl, supabaseAnonKey);
  return browserClient;
}
