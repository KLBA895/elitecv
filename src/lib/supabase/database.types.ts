export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
          Tables: {
            cv_access_codes: {
        Row: {
          access_level: string
          activated_at: string | null
          code_hash: string
          cover_letter_access: boolean
          created_at: string
          customer_email: string
          english_access: boolean
          executive_layout_access: boolean
          expires_at: string
          id: string
          is_active: boolean
          last_used_at: string | null
          max_usage_count: number
          notes: string | null
          professional_layout_access: boolean
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          access_level: string
          activated_at?: string | null
          code_hash: string
          cover_letter_access?: boolean
          created_at?: string
          customer_email: string
          english_access?: boolean
          executive_layout_access?: boolean
          expires_at: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          max_usage_count?: number
          notes?: string | null
          professional_layout_access?: boolean
          usage_count?: number
        }
        Update: {
          access_level?: string
          activated_at?: string | null
          code_hash?: string
          cover_letter_access?: boolean
          created_at?: string
          customer_email?: string
          english_access?: boolean
          executive_layout_access?: boolean
          expires_at?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          max_usage_count?: number
          notes?: string | null
          professional_layout_access?: boolean
          usage_count?: number
        }
        Relationships: []
      }
            orders: {
        Row: {
          access_code: string | null
          addons: Json | null
          confirmation_email_sent: boolean | null
          created_at: string
          customer_email: string | null
          customer_name: string | null
          id: number
          language: string | null
          order_number: string | null
          package: string | null
          paid_at: string | null
          payment_method: string | null
          payment_status: string | null
          stripe_payment_intent: string | null
          stripe_session_id: string | null
          total_amount: number | null
        }
        ComputedFields: never
        Insert: {
          access_code?: string | null
          addons?: Json | null
          confirmation_email_sent?: boolean | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          id?: number
          language?: string | null
          order_number?: string | null
          package?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          total_amount?: number | null
        }
        Update: {
          access_code?: string | null
          addons?: Json | null
          confirmation_email_sent?: boolean | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          id?: number
          language?: string | null
          order_number?: string | null
          package?: string | null
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          total_amount?: number | null
        }
        Relationships: []
      }
            stripe_processed_sessions: {
        Row: {
          created_at: string
          event_id: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id?: string | null
          session_id: string
        }
        Update: {
          created_at?: string
          event_id?: string | null
          session_id?: string
        }
        Relationships: []
      }
            "admin_members": {
                  Row: {
                    "active": boolean,"created_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"role": string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"email": string,"first_name": string | null,"id": string,"last_name": string | null,"market": string,"preferred_language": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"first_name"?: string | null,"id"?: string,"last_name"?: string | null,"market": string,"preferred_language"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"first_name"?: string | null,"id"?: string,"last_name"?: string | null,"market"?: string,"preferred_language"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"order_access_tokens": {
                  Row: {
                    "created_at": string,"expires_at": string,"id": string,"order_id": string,"revoked_at": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"id"?: string,"order_id": string,"revoked_at"?: string | null,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"id"?: string,"order_id"?: string,"revoked_at"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_access_tokens_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_documents": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"document_language": string | null,"document_type": string,"id": string,"order_id": string,"retention_until": string | null,"status": string,"storage_path": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"document_language"?: string | null,"document_type": string,"id"?: string,"order_id": string,"retention_until"?: string | null,"status"?: string,"storage_path": string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"document_language"?: string | null,"document_type"?: string,"id"?: string,"order_id"?: string,"retention_until"?: string | null,"status"?: string,"storage_path"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_documents_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "created_at": string,"id": string,"order_id": string,"product_key": string,"quantity": number,"total_cents": number | null,"unit_amount_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"order_id": string,"product_key": string,"quantity": number,"total_cents"?: never,"unit_amount_cents": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"order_id"?: string,"product_key"?: string,"quantity"?: number,"total_cents"?: never,"unit_amount_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_management_audit": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": string,"new_value": Json | null,"old_value": Json | null,"order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"new_value"?: Json | null,"old_value"?: Json | null,"order_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"new_value"?: Json | null,"old_value"?: Json | null,"order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_management_audit_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "amount_cents": number,"created_at": string,"currency": string,"event_type": string,"id": string,"occurred_at": string,"order_id": string,"provider": string,"provider_event_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"currency": string,"event_type": string,"id"?: string,"occurred_at": string,"order_id": string,"provider": string,"provider_event_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"currency"?: string,"event_type"?: string,"id"?: string,"occurred_at"?: string,"order_id"?: string,"provider"?: string,"provider_event_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_order_id_currency_fkey"
      columns: ["order_id","currency"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id","currency"]
    }
                  ]
                },"service_orders": {
                  Row: {
                    "assigned_to": string | null,"catalog_version": string,"cover_letter_languages": (string)[],"created_at": string,"currency": string,"customer_id": string,"discount_cents": number,"document_language": string,"id": string,"idempotency_key": string | null,"interface_language": string,"internal_notes": string | null,"market": string,"order_number": number,"order_status": string,"payment_channel": string,"payment_status": string,"plan_key": string,"processing_status": string,"processing_updated_at": string,"request_fingerprint": string | null,"stripe_session_id": string | null,"subtotal_cents": number,"total_cents": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"catalog_version": string,"cover_letter_languages"?: (string)[],"created_at"?: string,"currency": string,"customer_id": string,"discount_cents"?: number,"document_language": string,"id"?: string,"idempotency_key"?: string | null,"interface_language": string,"internal_notes"?: string | null,"market": string,"order_number"?: never,"order_status"?: string,"payment_channel": string,"payment_status"?: string,"plan_key": string,"processing_status"?: string,"processing_updated_at"?: string,"request_fingerprint"?: string | null,"stripe_session_id"?: string | null,"subtotal_cents": number,"total_cents": number,"updated_at"?: string
                  }
                  Update: {
                    "assigned_to"?: string | null,"catalog_version"?: string,"cover_letter_languages"?: (string)[],"created_at"?: string,"currency"?: string,"customer_id"?: string,"discount_cents"?: number,"document_language"?: string,"id"?: string,"idempotency_key"?: string | null,"interface_language"?: string,"internal_notes"?: string | null,"market"?: string,"order_number"?: never,"order_status"?: string,"payment_channel"?: string,"payment_status"?: string,"plan_key"?: string,"processing_status"?: string,"processing_updated_at"?: string,"request_fingerprint"?: string | null,"stripe_session_id"?: string | null,"subtotal_cents"?: number,"total_cents"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_update_service_order":
{ Args: { "p_actor_id": string,"p_assigned_to": string,"p_internal_notes": string,"p_order_id": string,"p_processing_status": string,"p_update_assigned_to": boolean,"p_update_internal_notes": boolean,"p_update_processing_status": boolean }; Returns: Json
                           },
"confirm_test_stripe_payment":
{ Args: { "p_amount_cents": number,"p_catalog_version": string,"p_currency": string,"p_event_id": string,"p_event_type": string,"p_market": string,"p_occurred_at": string,"p_order_id": string,"p_order_number": number,"p_session_id": string }; Returns: Json
                           },
"confirm_live_stripe_payment":
{ Args: { "p_amount_cents": number,"p_catalog_version": string,"p_currency": string,"p_event_id": string,"p_event_type": string,"p_market": string,"p_occurred_at": string,"p_order_id": string,"p_order_number": number,"p_session_id": string }; Returns: Json
                           } |
{ Args: { "p_amount_cents": number,"p_currency": string,"p_event_id": string,"p_event_type": string,"p_occurred_at": string,"p_order_id": string,"p_session_id": string }; Returns: Json
                           },
"confirm_stripe_payment":
{ Args: { "p_amount_cents": number,"p_currency": string,"p_event_id": string,"p_event_type": string,"p_occurred_at": string,"p_order_id": string,"p_session_id": string }; Returns: Json
                           },
"create_service_order":
{ Args: { "p_customer": Json,"p_idempotency_key": string,"p_quote": Json }; Returns: Json
                           },
"create_service_order_with_access":
{ Args: { "p_access_token_hash": string,"p_customer": Json,"p_idempotency_key": string,"p_quote": Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {

          }
        }
} as const
