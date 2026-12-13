export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      ai_usage_events: {
        Row: {
          completion_tokens: number | null
          created_at: string
          error_code: string | null
          estimated_cost_usd: number | null
          id: string
          model: string | null
          prompt_tokens: number | null
          session_id: string | null
          success: boolean
        }
        Insert: {
          completion_tokens?: number | null
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          id?: string
          model?: string | null
          prompt_tokens?: number | null
          session_id?: string | null
          success?: boolean
        }
        Update: {
          completion_tokens?: number | null
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          id?: string
          model?: string | null
          prompt_tokens?: number | null
          session_id?: string | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          dwell_ms: number | null
          id: string
          ingested_at: string
          kind: Database["public"]["Enums"]["analytics_event_kind"]
          occurred_at: string
          path: string | null
          product_id: string | null
          product_slug: string | null
          props: Json
          quantity: number | null
          referrer_host: string | null
          session_key: string
          visitor_key: string | null
        }
        Insert: {
          dwell_ms?: number | null
          id?: string
          ingested_at?: string
          kind: Database["public"]["Enums"]["analytics_event_kind"]
          occurred_at?: string
          path?: string | null
          product_id?: string | null
          product_slug?: string | null
          props?: Json
          quantity?: number | null
          referrer_host?: string | null
          session_key: string
          visitor_key?: string | null
        }
        Update: {
          dwell_ms?: number | null
          id?: string
          ingested_at?: string
          kind?: Database["public"]["Enums"]["analytics_event_kind"]
          occurred_at?: string
          path?: string | null
          product_id?: string | null
          product_slug?: string | null
          props?: Json
          quantity?: number | null
          referrer_host?: string | null
          session_key?: string
          visitor_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          row_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          row_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          cover_image: string | null
          cover_image_hover: string | null
          created_at: string
          description: string | null
          icon: string | null
          id: string
          insight: string | null
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          cover_image?: string | null
          cover_image_hover?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          insight?: string | null
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          cover_image?: string | null
          cover_image_hover?: string | null
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          insight?: string | null
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          product_slugs: string[]
          role: Database["public"]["Enums"]["chat_role"]
          session_id: string
          source: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          product_slugs?: string[]
          role: Database["public"]["Enums"]["chat_role"]
          session_id: string
          source?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          product_slugs?: string[]
          role?: Database["public"]["Enums"]["chat_role"]
          session_id?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          opaque_token: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          opaque_token: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          opaque_token?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      chat_state: {
        Row: {
          session_id: string
          state: Json
          updated_at: string
        }
        Insert: {
          session_id: string
          state?: Json
          updated_at?: string
        }
        Update: {
          session_id?: string
          state?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_state_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_handoffs: {
        Row: {
          channel: string
          created_at: string
          id: string
          payload: Json
          session_id: string | null
        }
        Insert: {
          channel?: string
          created_at?: string
          id?: string
          payload?: Json
          session_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          payload?: Json
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "commercial_handoffs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      inspector_knowledge_gaps: {
        Row: {
          category_slug: string | null
          created_at: string
          hit_count: number
          id: string
          last_user_snippet: string | null
          status: string
          topic_key: string
          updated_at: string
        }
        Insert: {
          category_slug?: string | null
          created_at?: string
          hit_count?: number
          id?: string
          last_user_snippet?: string | null
          status?: string
          topic_key: string
          updated_at?: string
        }
        Update: {
          category_slug?: string | null
          created_at?: string
          hit_count?: number
          id?: string
          last_user_snippet?: string | null
          status?: string
          topic_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      inspector_knowledge_notes: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          topic_key: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          body: string
          created_at?: string
          id?: string
          topic_key: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          topic_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      inspector_weak_turns: {
        Row: {
          created_at: string
          dropped_slugs: string[]
          failure_kind: string
          id: string
          intent: string | null
          meta: Json
          product_slugs: string[]
          reply_snippet: string | null
          session_hash: string | null
          source: string | null
          user_snippet: string | null
          weak_turn_streak: number
        }
        Insert: {
          created_at?: string
          dropped_slugs?: string[]
          failure_kind: string
          id?: string
          intent?: string | null
          meta?: Json
          product_slugs?: string[]
          reply_snippet?: string | null
          session_hash?: string | null
          source?: string | null
          user_snippet?: string | null
          weak_turn_streak?: number
        }
        Update: {
          created_at?: string
          dropped_slugs?: string[]
          failure_kind?: string
          id?: string
          intent?: string | null
          meta?: Json
          product_slugs?: string[]
          reply_snippet?: string | null
          session_hash?: string | null
          source?: string | null
          user_snippet?: string | null
          weak_turn_streak?: number
        }
        Relationships: []
      }
      etl_watermarks: {
        Row: {
          cursor_at: string
          job: string
          updated_at: string
        }
        Insert: {
          cursor_at?: string
          job: string
          updated_at?: string
        }
        Update: {
          cursor_at?: string
          job?: string
          updated_at?: string
        }
        Relationships: []
      }
      idempotency_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          key: string
          response: Json | null
          scope: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          key: string
          response?: Json | null
          scope: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          key?: string
          response?: Json | null
          scope?: string
        }
        Relationships: []
      }
      inventory_levels: {
        Row: {
          on_hand: number
          eleventa_on_hand: number
          eleventa_synced_at: string | null
          product_id: string
          reserved: number
          updated_at: string
        }
        Insert: {
          on_hand?: number
          eleventa_on_hand?: number
          eleventa_synced_at?: string | null
          product_id: string
          reserved?: number
          updated_at?: string
        }
        Update: {
          on_hand?: number
          eleventa_on_hand?: number
          eleventa_synced_at?: string | null
          product_id?: string
          reserved?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_levels_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_web_pending: {
        Row: {
          id: string
          order_id: string
          order_item_id: string | null
          product_id: string
          quantity: number
          status: Database["public"]["Enums"]["inventory_web_pending_status"]
          created_at: string
          matched_at: string | null
          matched_eleventa_on_hand: number | null
          notes: string | null
        }
        Insert: {
          id?: string
          order_id: string
          order_item_id?: string | null
          product_id: string
          quantity: number
          status?: Database["public"]["Enums"]["inventory_web_pending_status"]
          created_at?: string
          matched_at?: string | null
          matched_eleventa_on_hand?: number | null
          notes?: string | null
        }
        Update: {
          id?: string
          order_id?: string
          order_item_id?: string | null
          product_id?: string
          quantity?: number
          status?: Database["public"]["Enums"]["inventory_web_pending_status"]
          created_at?: string
          matched_at?: string | null
          matched_eleventa_on_hand?: number | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_web_pending_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_web_pending_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_reservations: {
        Row: {
          committed_at: string | null
          created_at: string
          expires_at: string
          id: string
          order_id: string
          product_id: string
          quantity: number
          released_at: string | null
        }
        Insert: {
          committed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          order_id: string
          product_id: string
          quantity: number
          released_at?: string | null
        }
        Update: {
          committed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          order_id?: string
          product_id?: string
          quantity?: number
          released_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          product_slug: string
          quantity: number
          sku: string | null
          unit_price_cop: number
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          product_slug: string
          quantity: number
          sku?: string | null
          unit_price_cop: number
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          product_slug?: string
          quantity?: number
          sku?: string | null
          unit_price_cop?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          actor: string
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          order_id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          actor?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cancelled_at: string | null
          confirmed_at: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_phone: string | null
          customer_document: string | null
          delivered_at: string | null

          fulfilled_at: string | null
          id: string
          paid_at: string | null
          preparing_at: string | null
          reference: string
          refunded_at: string | null
          shipped_at: string | null
          shipping_snapshot: Json
          status: Database["public"]["Enums"]["order_status"]
          subtotal_cop: number
          survey_sent_at: string | null
          updated_at: string
          user_id: string | null
          merchandise_cop: number
          discount_cop: number
          free_shipping: boolean
          coupon_id: string | null
          coupon_code: string | null
          shipping_cop: number
          shipping_zone: string | null
        }
        Insert: {
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_phone?: string | null
          customer_document?: string | null
          delivered_at?: string | null
          fulfilled_at?: string | null
          id?: string
          paid_at?: string | null
          preparing_at?: string | null
          reference: string
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_snapshot?: Json
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cop?: number
          survey_sent_at?: string | null
          updated_at?: string
          user_id?: string | null
          merchandise_cop?: number
          discount_cop?: number
          free_shipping?: boolean
          coupon_id?: string | null
          coupon_code?: string | null
          shipping_cop?: number
          shipping_zone?: string | null
        }
        Update: {
          cancelled_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_phone?: string | null
          customer_document?: string | null
          delivered_at?: string | null
          fulfilled_at?: string | null
          id?: string
          paid_at?: string | null
          preparing_at?: string | null
          reference?: string
          refunded_at?: string | null
          shipped_at?: string | null
          shipping_snapshot?: Json
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_cop?: number
          survey_sent_at?: string | null
          updated_at?: string
          user_id?: string | null
          merchandise_cop?: number
          discount_cop?: number
          free_shipping?: boolean
          coupon_id?: string | null
          coupon_code?: string | null
          shipping_cop?: number
          shipping_zone?: string | null
        }
        Relationships: []
      }
      auth_login_guards: {
        Row: {
          failed_count: number
          locked_until: string | null
          subject_hash: string
          updated_at: string
          window_started_at: string
        }
        Insert: {
          failed_count?: number
          locked_until?: string | null
          subject_hash: string
          updated_at?: string
          window_started_at?: string
        }
        Update: {
          failed_count?: number
          locked_until?: string | null
          subject_hash?: string
          updated_at?: string
          window_started_at?: string
        }
        Relationships: []
      }
      email_outbox: {
        Row: {
          created_at: string
          dedupe_key: string
          error_code: string | null
          id: string
          order_id: string | null
          provider_message_id: string | null
          sent_at: string | null
          status: string
          subject: string
          template: string
          to_email: string
        }
        Insert: {
          created_at?: string
          dedupe_key: string
          error_code?: string | null
          id?: string
          order_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          subject: string
          template: string
          to_email: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          error_code?: string | null
          id?: string
          order_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          template?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          order_id: string
          score: number | null
          submitted_at: string | null
          token: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          order_id: string
          score?: number | null
          submitted_at?: string | null
          token: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          order_id?: string
          score?: number | null
          submitted_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_feedback_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          event_id: string
          event_type: string
          id: string
          payload: Json
          payment_id: string
          received_at: string
        }
        Insert: {
          event_id: string
          event_type: string
          id?: string
          payload: Json
          payment_id: string
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          id?: string
          payload?: Json
          payment_id?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_status_history: {
        Row: {
          actor: string
          created_at: string
          from_status: Database["public"]["Enums"]["payment_status"] | null
          id: string
          payment_id: string
          reason: string | null
          to_status: Database["public"]["Enums"]["payment_status"]
        }
        Insert: {
          actor?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["payment_status"] | null
          id?: string
          payment_id: string
          reason?: string | null
          to_status: Database["public"]["Enums"]["payment_status"]
        }
        Update: {
          actor?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["payment_status"] | null
          id?: string
          payment_id?: string
          reason?: string | null
          to_status?: Database["public"]["Enums"]["payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payment_status_history_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cop: number
          approved_at: string | null
          created_at: string
          failed_at: string | null
          id: string
          order_id: string
          proof_uploaded_at: string | null
          proof_url: string | null
          proof_sha256: string | null
          proof_attempts: number
          proof_rejected_at: string | null
          proof_rejection_reason: string | null
          verified_amount_cop: number | null
          bank_reference: string | null
          verified_by: string | null
          provider: string
          provider_transaction_id: string | null
          raw_payload: Json | null
          reference: string
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          amount_cop: number
          approved_at?: string | null
          created_at?: string
          failed_at?: string | null
          id?: string
          order_id: string
          proof_uploaded_at?: string | null
          proof_url?: string | null
          proof_sha256?: string | null
          proof_attempts?: number
          proof_rejected_at?: string | null
          proof_rejection_reason?: string | null
          verified_amount_cop?: number | null
          bank_reference?: string | null
          verified_by?: string | null
          provider?: string
          provider_transaction_id?: string | null
          raw_payload?: Json | null
          reference: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount_cop?: number
          approved_at?: string | null
          created_at?: string
          failed_at?: string | null
          id?: string
          order_id?: string
          proof_uploaded_at?: string | null
          proof_url?: string | null
          proof_sha256?: string | null
          proof_attempts?: number
          proof_rejected_at?: string | null
          proof_rejection_reason?: string | null
          verified_amount_cop?: number | null
          bank_reference?: string | null
          verified_by?: string | null
          provider?: string
          provider_transaction_id?: string | null
          raw_payload?: Json | null
          reference?: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_engagement_daily: {
        Row: {
          add_to_carts: number
          avg_dwell_ms: number
          checkout_starts: number
          day: string
          product_id: string | null
          product_slug: string
          revenue_cop: number
          total_dwell_ms: number
          unique_sessions: number
          units_sold: number
          updated_at: string
          views: number
        }
        Insert: {
          add_to_carts?: number
          avg_dwell_ms?: number
          checkout_starts?: number
          day: string
          product_id?: string | null
          product_slug: string
          revenue_cop?: number
          total_dwell_ms?: number
          unique_sessions?: number
          units_sold?: number
          updated_at?: string
          views?: number
        }
        Update: {
          add_to_carts?: number
          avg_dwell_ms?: number
          checkout_starts?: number
          day?: string
          product_id?: string | null
          product_slug?: string
          revenue_cop?: number
          total_dwell_ms?: number
          unique_sessions?: number
          units_sold?: number
          updated_at?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_engagement_daily_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          product_id: string
          sort_order: number
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          product_id?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_prices: {
        Row: {
          amount_cop: number
          created_at: string
          id: string
          product_id: string
          updated_at: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          amount_cop: number
          created_at?: string
          id?: string
          product_id: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          amount_cop?: number
          created_at?: string
          id?: string
          product_id?: string
          updated_at?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_relations: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["relation_kind"]
          note: string | null
          product_id: string
          reason: string | null
          target_product_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["relation_kind"]
          note?: string | null
          product_id: string
          reason?: string | null
          target_product_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["relation_kind"]
          note?: string | null
          product_id?: string
          reason?: string | null
          target_product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_relations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_relations_target_product_id_fkey"
            columns: ["target_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand: string
          category: string
          certainty: Database["public"]["Enums"]["product_certainty"]
          certainty_profile: string
          condition: Database["public"]["Enums"]["product_condition"]
          cost_cop: number | null
          created_at: string
          filter_specs: Json
          for_who: string[]
          id: string
          name: string
          not_for_who: string[]
          sku: string | null
          slug: string
          specs_highlight: string[]
          status: Database["public"]["Enums"]["product_status"]
          supplier_orderable: boolean
          updated_at: string
          usage_profile: Database["public"]["Enums"]["usage_profile"]
          variant: Database["public"]["Enums"]["product_variant"]
          verdict: string
        }
        Insert: {
          brand: string
          category: string
          certainty?: Database["public"]["Enums"]["product_certainty"]
          certainty_profile?: string
          condition?: Database["public"]["Enums"]["product_condition"]
          cost_cop?: number | null
          created_at?: string
          filter_specs?: Json
          for_who?: string[]
          id?: string
          name: string
          not_for_who?: string[]
          sku?: string | null
          slug: string
          specs_highlight?: string[]
          status?: Database["public"]["Enums"]["product_status"]
          supplier_orderable?: boolean
          updated_at?: string
          usage_profile?: Database["public"]["Enums"]["usage_profile"]
          variant?: Database["public"]["Enums"]["product_variant"]
          verdict?: string
        }
        Update: {
          brand?: string
          category?: string
          certainty?: Database["public"]["Enums"]["product_certainty"]
          certainty_profile?: string
          condition?: Database["public"]["Enums"]["product_condition"]
          cost_cop?: number | null
          created_at?: string
          filter_specs?: Json
          for_who?: string[]
          id?: string
          name?: string
          not_for_who?: string[]
          sku?: string | null
          slug?: string
          specs_highlight?: string[]
          status?: Database["public"]["Enums"]["product_status"]
          supplier_orderable?: boolean
          updated_at?: string
          usage_profile?: Database["public"]["Enums"]["usage_profile"]
          variant?: Database["public"]["Enums"]["product_variant"]
          verdict?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      recommendation_events: {
        Row: {
          created_at: string
          id: string
          product_slugs: string[]
          reason: string | null
          session_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          product_slugs?: string[]
          reason?: string | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_slugs?: string[]
          reason?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      site_funnel_daily: {
        Row: {
          add_to_carts: number
          avg_dwell_ms: number
          checkout_completes: number
          checkout_starts: number
          day: string
          orders_paid: number
          product_views: number
          revenue_cop: number
          unique_sessions: number
          unique_visitors: number
          updated_at: string
        }
        Insert: {
          add_to_carts?: number
          avg_dwell_ms?: number
          checkout_completes?: number
          checkout_starts?: number
          day: string
          orders_paid?: number
          product_views?: number
          revenue_cop?: number
          unique_sessions?: number
          unique_visitors?: number
          updated_at?: string
        }
        Update: {
          add_to_carts?: number
          avg_dwell_ms?: number
          checkout_completes?: number
          checkout_starts?: number
          day?: string
          orders_paid?: number
          product_views?: number
          revenue_cop?: number
          unique_sessions?: number
          unique_visitors?: number
          updated_at?: string
        }
        Relationships: []
      }
      store_policies: {
        Row: {
          body: string
          id: string
          key: string
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          id?: string
          key: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          id?: string
          key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      commit_inventory_reservations: {
        Args: { p_order_id: string }
        Returns: number
      }
      commit_inventory_reservations_hold_only: {
        Args: { p_order_id: string }
        Returns: number
      }
      current_price: { Args: { p_product_id: string }; Returns: number }
      has_app_role: {
        Args: { roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      ingest_analytics_events: { Args: { p_events: Json }; Returns: number }
      is_admin: { Args: never; Returns: boolean }
      is_valid_order_transition: {
        Args: {
          p_from: Database["public"]["Enums"]["order_status"]
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: boolean
      }
      purge_expired_ai_telemetry: {
        Args: { p_retention_days: number }
        Returns: number
      }
      purge_expired_analytics_events: {
        Args: { p_retention_days: number }
        Returns: number
      }
      purge_expired_audit_logs: {
        Args: { p_retention_days: number }
        Returns: number
      }
      purge_expired_chat_data: {
        Args: { p_retention_days: number }
        Returns: number
      }
      purge_expired_idempotency_keys: { Args: never; Returns: number }
      inventory_sellable_qty: {
        Args: { p_product_id: string }
        Returns: number
      }
      inventory_open_pending_qty: {
        Args: { p_product_id: string }
        Returns: number
      }
      release_expired_inventory_reservations: { Args: never; Returns: number }
      release_inventory_reservations: {
        Args: { p_order_id: string }
        Returns: number
      }
      reserve_inventory: {
        Args: { p_order_id: string; p_ttl_minutes: number }
        Returns: boolean
      }
      run_analytics_etl: { Args: { p_lookback_hours?: number }; Returns: Json }
      run_data_hygiene: {
        Args: {
          p_ai_telemetry_retention_days?: number
          p_audit_retention_days?: number
          p_chat_retention_days?: number
        }
        Returns: Json
      }
      transition_order_status: {
        Args: {
          p_actor?: string
          p_order_id: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["order_status"]
        }
        Returns: boolean
      }
      transition_payment_status: {
        Args: {
          p_actor?: string
          p_payment_id: string
          p_provider_transaction_id?: string
          p_reason?: string
          p_to: Database["public"]["Enums"]["payment_status"]
        }
        Returns: boolean
      }
    }
    Enums: {
      analytics_event_kind:
        | "product_view"
        | "product_dwell"
        | "page_view"
        | "page_dwell"
        | "catalog_impression"
        | "add_to_cart"
        | "checkout_start"
        | "checkout_complete"
        | "recommendation_impression"
        | "recommendation_click"
      app_role: "admin" | "catalog_manager" | "support" | "viewer"
      chat_role: "user" | "advisor" | "system"
      order_status:
        | "draft"
        | "pending_payment"
        | "paid"
        | "fulfilled"
        | "cancelled"
        | "refunded"
        | "confirmed"
        | "preparing"
        | "shipped"
        | "delivered"
      payment_status: "pending" | "approved" | "declined" | "voided" | "error"
      coupon_kind: "percent_off" | "amount_off" | "free_shipping"
      product_category:
        | "portatiles"
        | "monitores"
        | "componentes"
        | "webcams"
        | "audio"
        | "mouses"
        | "impresion"
        | "tablets"
        | "reacondicionados"
      product_certainty: "alto" | "medio" | "condicionado"
      product_condition: "new" | "refurbished"
      product_status: "active" | "archived" | "draft"
      product_variant: "standard" | "recommended" | "anchor"
      relation_kind: "compatible" | "combo" | "similar"
      usage_profile: "gaming" | "office" | "creator" | "business" | "general"
      inventory_web_pending_status: "open" | "matched" | "cancelled"
      supplier_need_status: "open" | "ordered" | "received" | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof Database
}
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof Database
}
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      analytics_event_kind: [
        "product_view",
        "product_dwell",
        "page_view",
        "page_dwell",
        "catalog_impression",
        "add_to_cart",
        "checkout_start",
        "checkout_complete",
        "recommendation_impression",
        "recommendation_click",
      ],
      app_role: ["admin", "catalog_manager", "support", "viewer"],
      chat_role: ["user", "advisor", "system"],
      order_status: [
        "draft",
        "pending_payment",
        "paid",
        "fulfilled",
        "cancelled",
        "refunded",
        "confirmed",
        "preparing",
        "shipped",
        "delivered",
      ],
      payment_status: ["pending", "approved", "declined", "voided", "error"],
      coupon_kind: ["percent_off", "amount_off", "free_shipping"],
      product_category: [
        "portatiles",
        "monitores",
        "componentes",
        "webcams",
        "audio",
        "mouses",
        "impresion",
        "tablets",
        "reacondicionados",
      ],
      product_certainty: ["alto", "medio", "condicionado"],
      product_condition: ["new", "refurbished"],
      product_status: ["active", "archived", "draft"],
      product_variant: ["standard", "recommended", "anchor"],
      relation_kind: ["compatible", "combo", "similar"],
      usage_profile: ["gaming", "office", "creator", "business", "general"],
      inventory_web_pending_status: ["open", "matched", "cancelled"],
      supplier_need_status: ["open", "ordered", "received", "cancelled"],
    },
  },
} as const

