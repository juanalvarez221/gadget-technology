/**
 * Placeholder Database types. Replace with `npm run db:types` after `supabase start`.
 * Kept minimal so the app typechecks before the local stack is running.
 *
 * `Relationships` is required by postgrest-js: a table without it does not
 * satisfy `GenericTable` and every query on it collapses to `never`. The
 * generated types will fill in the real foreign keys.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          slug: string;
          name: string;
          icon: string | null;
          description: string | null;
          insight: string | null;
          cover_image: string | null;
          cover_image_hover: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["categories"]["Row"]> & {
          slug: string;
          name: string;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Row"]>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          slug: string;
          sku: string | null;
          name: string;
          brand: string;
          category: string;
          usage_profile: string;
          certainty: string;
          certainty_profile: string;
          verdict: string;
          variant: string;
          status: string;
          for_who: string[];
          not_for_who: string[];
          specs_highlight: string[];
          filter_specs: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["products"]["Row"]> & {
          slug: string;
          name: string;
          brand: string;
          category: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Row"]>;
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          url: string;
          sort_order: number;
          is_primary: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["product_images"]["Row"]> & {
          product_id: string;
          url: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_images"]["Row"]>;
        Relationships: [];
      };
      product_prices: {
        Row: {
          id: string;
          product_id: string;
          amount_cop: number;
          valid_from: string;
          valid_to: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["product_prices"]["Row"]> & {
          product_id: string;
          amount_cop: number;
        };
        Update: Partial<Database["public"]["Tables"]["product_prices"]["Row"]>;
        Relationships: [];
      };
      inventory_levels: {
        Row: {
          product_id: string;
          on_hand: number;
          reserved: number;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["inventory_levels"]["Row"]> & {
          product_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["inventory_levels"]["Row"]>;
        Relationships: [];
      };
      product_relations: {
        Row: {
          id: string;
          product_id: string;
          target_product_id: string;
          kind: string;
          reason: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["product_relations"]["Row"]> & {
          product_id: string;
          target_product_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_relations"]["Row"]>;
        Relationships: [];
      };
      store_policies: {
        Row: {
          id: string;
          key: string;
          title: string;
          body: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["store_policies"]["Row"]> & {
          key: string;
          title: string;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["store_policies"]["Row"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string | null;
          display_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: Database["public"]["Enums"]["app_role"];
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["user_roles"]["Row"]> & {
          user_id: string;
          role: Database["public"]["Enums"]["app_role"];
        };
        Update: Partial<Database["public"]["Tables"]["user_roles"]["Row"]>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          table_name: string;
          row_id: string | null;
          before_data: Json | null;
          after_data: Json | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]> & {
          action: string;
          table_name: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]>;
        Relationships: [];
      };
      chat_sessions: {
        Row: {
          id: string;
          opaque_token: string;
          user_id: string | null;
          created_at: string;
          updated_at: string;
          last_message_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["chat_sessions"]["Row"]> & {
          opaque_token: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_sessions"]["Row"]>;
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          session_id: string;
          role: Database["public"]["Enums"]["chat_role"];
          content: string;
          product_slugs: string[];
          source: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["chat_messages"]["Row"]> & {
          session_id: string;
          role: Database["public"]["Enums"]["chat_role"];
          content: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_messages"]["Row"]>;
        Relationships: [];
      };
      chat_state: {
        Row: {
          session_id: string;
          state: Json;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["chat_state"]["Row"]> & {
          session_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_state"]["Row"]>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          reference: string;
          user_id: string | null;
          status: Database["public"]["Enums"]["order_status"];
          currency: string;
          subtotal_cop: number;
          customer_email: string | null;
          customer_phone: string | null;
          shipping_snapshot: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["orders"]["Row"]> & {
          reference: string;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Row"]>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string | null;
          product_slug: string;
          product_name: string;
          sku: string | null;
          unit_price_cop: number;
          quantity: number;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["order_items"]["Row"]> & {
          order_id: string;
          product_slug: string;
          product_name: string;
          unit_price_cop: number;
          quantity: number;
        };
        Update: Partial<Database["public"]["Tables"]["order_items"]["Row"]>;
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          reference: string;
          status: Database["public"]["Enums"]["payment_status"];
          amount_cop: number;
          provider_transaction_id: string | null;
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payments"]["Row"]> & {
          order_id: string;
          reference: string;
          amount_cop: number;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Row"]>;
        Relationships: [];
      };
      payment_events: {
        Row: {
          id: string;
          payment_id: string;
          event_id: string;
          event_type: string;
          payload: Json;
          received_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payment_events"]["Row"]> & {
          payment_id: string;
          event_id: string;
          event_type: string;
          payload: Json;
        };
        Update: Partial<Database["public"]["Tables"]["payment_events"]["Row"]>;
        Relationships: [];
      };
      inventory_reservations: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          quantity: number;
          expires_at: string;
          released_at: string | null;
          created_at: string;
        };
        Insert: Partial<
          Database["public"]["Tables"]["inventory_reservations"]["Row"]
        > & {
          order_id: string;
          product_id: string;
          quantity: number;
          expires_at: string;
        };
        Update: Partial<Database["public"]["Tables"]["inventory_reservations"]["Row"]>;
        Relationships: [];
      };
      idempotency_keys: {
        Row: {
          key: string;
          scope: string;
          response: Json | null;
          created_at: string;
          expires_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["idempotency_keys"]["Row"]> & {
          key: string;
          scope: string;
        };
        Update: Partial<Database["public"]["Tables"]["idempotency_keys"]["Row"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_price: {
        Args: { p_product_id: string };
        Returns: number;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      reserve_inventory: {
        Args: { p_order_id: string; p_ttl_minutes: number };
        Returns: boolean;
      };
      release_inventory_reservations: {
        Args: { p_order_id: string };
        Returns: number;
      };
      purge_expired_chat_data: {
        Args: { p_retention_days: number };
        Returns: number;
      };
      release_expired_inventory_reservations: {
        Args: Record<string, never>;
        Returns: number;
      };
      purge_expired_idempotency_keys: {
        Args: Record<string, never>;
        Returns: number;
      };
      purge_expired_ai_telemetry: {
        Args: { p_retention_days: number };
        Returns: number;
      };
      purge_expired_audit_logs: {
        Args: { p_retention_days: number };
        Returns: number;
      };
      run_data_hygiene: {
        Args: {
          p_chat_retention_days?: number;
          p_ai_telemetry_retention_days?: number;
          p_audit_retention_days?: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      product_category:
        | "portatiles"
        | "monitores"
        | "componentes"
        | "webcams"
        | "audio"
        | "mouses"
        | "impresion";
      chat_role: "user" | "advisor" | "system";
      order_status:
        | "draft"
        | "pending_payment"
        | "paid"
        | "fulfilled"
        | "cancelled"
        | "refunded";
      payment_status: "pending" | "approved" | "declined" | "voided" | "error";
      app_role: "admin" | "catalog_manager" | "support" | "viewer";
    };
    CompositeTypes: Record<string, never>;
  };
}
