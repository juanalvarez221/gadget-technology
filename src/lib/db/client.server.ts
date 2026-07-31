import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAdminEnv } from "@/lib/env.server";
import type { Database } from "@/lib/db/database.types";

let adminClient: SupabaseClient<Database> | null = null;

/** Service-role client. Server-only. Bypasses RLS — use sparingly. */
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (adminClient) return adminClient;
  const { url, serviceRoleKey } = requireSupabaseAdminEnv();
  adminClient = createClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return adminClient;
}
