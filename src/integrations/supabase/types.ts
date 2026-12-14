export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      aftersales_appointments: {
        Row: {
          claim_id: string
          created_at: string
          created_via: string
          customer_email: string | null
          customer_notes: string | null
          employee_email: string | null
          employee_id: string
          employee_name: string | null
          end_at: string
          google_event_id: string | null
          google_event_link: string | null
          id: string
          location: string | null
          start_at: string
          status: string
          updated_at: string
        }
        Insert: {
          claim_id: string
          created_at?: string
          created_via?: string
          customer_email?: string | null
          customer_notes?: string | null
          employee_email?: string | null
          employee_id: string
          employee_name?: string | null
          end_at: string
          google_event_id?: string | null
          google_event_link?: string | null
          id?: string
          location?: string | null
          start_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          claim_id?: string
          created_at?: string
          created_via?: string
          customer_email?: string | null
          customer_notes?: string | null
          employee_email?: string | null
          employee_id?: string
          employee_name?: string | null
          end_at?: string
          google_event_id?: string | null
          google_event_link?: string | null
          id?: string
          location?: string | null
          start_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      aftersales_invitations: {
        Row: {
          claim_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          recipient_email: string | null
          token: string
          used_appointment_id: string | null
          used_at: string | null
        }
        Insert: {
          claim_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          recipient_email?: string | null
          token: string
          used_appointment_id?: string | null
          used_at?: string | null
        }
        Update: {
          claim_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          recipient_email?: string | null
          token?: string
          used_appointment_id?: string | null
          used_at?: string | null
        }
        Relationships: []
      }
      aftersales_settings: {
        Row: {
          buffer_minutes: number
          id: number
          location_address: string
          location_name: string
          max_lead_days: number
          min_lead_hours: number
          slot_duration_minutes: number
          timezone: string
          updated_at: string
          working_hours: Json
        }
        Insert: {
          buffer_minutes?: number
          id?: number
          location_address?: string
          location_name?: string
          max_lead_days?: number
          min_lead_hours?: number
          slot_duration_minutes?: number
          timezone?: string
          updated_at?: string
          working_hours?: Json
        }
        Update: {
          buffer_minutes?: number
          id?: number
          location_address?: string
          location_name?: string
          max_lead_days?: number
          min_lead_hours?: number
          slot_duration_minutes?: number
          timezone?: string
          updated_at?: string
          working_hours?: Json
        }
        Relationships: []
      }
      ai_response_examples: {
        Row: {
          ai_draft: string
          claim_id: string
          created_at: string
          created_by: string | null
          final_text: string
          id: string
        }
        Insert: {
          ai_draft: string
          claim_id: string
          created_at?: string
          created_by?: string | null
          final_text: string
          id?: string
        }
        Update: {
          ai_draft?: string
          claim_id?: string
          created_at?: string
          created_by?: string | null
          final_text?: string
          id?: string
        }
        Relationships: []
      }
      ai_skills: {
        Row: {
          created_at: string
          description: string | null
          enabled: boolean
          id: string
          instructions: string
          name: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          instructions: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled?: boolean
          id?: string
          instructions?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json | null
          new_value: Json | null
          old_value: Json | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json | null
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          blocked_by: string | null
          created_at: string
          expires_at: string | null
          id: string
          ip_address: string
          is_permanent: boolean
          reason: string | null
        }
        Insert: {
          blocked_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          ip_address: string
          is_permanent?: boolean
          reason?: string | null
        }
        Update: {
          blocked_by?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          ip_address?: string
          is_permanent?: boolean
          reason?: string | null
        }
        Relationships: []
      }
      chat_appointments: {
        Row: {
          appointment_at: string
          appointment_date: string
          appointment_time: string
          claim_id: string
          created_at: string
          customer_email: string | null
          employee_email: string | null
          employee_id: string | null
          employee_name: string | null
          ended_at: string | null
          id: string
          is_invited: boolean
          reminder_sent_at: string | null
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          appointment_at: string
          appointment_date: string
          appointment_time: string
          claim_id: string
          created_at?: string
          customer_email?: string | null
          employee_email?: string | null
          employee_id?: string | null
          employee_name?: string | null
          ended_at?: string | null
          id?: string
          is_invited?: boolean
          reminder_sent_at?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_at?: string
          appointment_date?: string
          appointment_time?: string
          claim_id?: string
          created_at?: string
          customer_email?: string | null
          employee_email?: string | null
          employee_id?: string | null
          employee_name?: string | null
          ended_at?: string | null
          id?: string
          is_invited?: boolean
          reminder_sent_at?: string | null
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_appointments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_invitations: {
        Row: {
          claim_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          recipient_email: string | null
          token: string
          used_appointment_id: string | null
          used_at: string | null
        }
        Insert: {
          claim_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          recipient_email?: string | null
          token: string
          used_appointment_id?: string | null
          used_at?: string | null
        }
        Update: {
          claim_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          recipient_email?: string | null
          token?: string
          used_appointment_id?: string | null
          used_at?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          appointment_id: string
          claim_id: string
          created_at: string
          id: string
          message: string
          sender_name: string | null
          sender_role: string
        }
        Insert: {
          appointment_id: string
          claim_id: string
          created_at?: string
          id?: string
          message: string
          sender_name?: string | null
          sender_role: string
        }
        Update: {
          appointment_id?: string
          claim_id?: string
          created_at?: string
          id?: string
          message?: string
          sender_name?: string | null
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "chat_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_legal_documents: {
        Row: {
          claim_id: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          label: string | null
          mime_type: string | null
          note: string | null
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          claim_id: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          label?: string | null
          mime_type?: string | null
          note?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          claim_id?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          label?: string | null
          mime_type?: string | null
          note?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "claim_legal_documents_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_statuses: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_final: boolean
          is_internal: boolean
          is_system: boolean
          label: string
          slug: string
          sort_order: number
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_final?: boolean
          is_internal?: boolean
          is_system?: boolean
          label: string
          slug: string
          sort_order?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_final?: boolean
          is_internal?: boolean
          is_system?: boolean
          label?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      claim_updates: {
        Row: {
          claim_id: string
          created_at: string
          created_by: string
          id: string
          is_final: boolean
          is_internal: boolean
          update_text: string
        }
        Insert: {
          claim_id: string
          created_at?: string
          created_by: string
          id?: string
          is_final?: boolean
          is_internal?: boolean
          update_text: string
        }
        Update: {
          claim_id?: string
          created_at?: string
          created_by?: string
          id?: string
          is_final?: boolean
          is_internal?: boolean
          update_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_updates_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
        ]
      }
      claims: {
        Row: {
          ai_assessment: Json | null
          ai_draft_response: string | null
          ai_generated_at: string | null
          ai_user_guidance: string | null
          archived_at: string | null
          assigned_to: string | null
          attachment_urls: string[] | null
          brand: string
          claim_description: string
          created_at: string
          customer_email: string
          customer_response_requested_at: string | null
          customer_response_submitted_at: string | null
          deleted_at: string | null
          first_name: string
          id: string
          incident_country: string | null
          incident_date: string | null
          invoice_number: string
          last_name: string
          license_plate: string
          mileage_km: number | null
          model: string
          phone_number: string | null
          resolved_at: string | null
          sale_document_name: string | null
          sale_document_uploaded_at: string | null
          sale_document_uploaded_by: string | null
          sale_document_url: string | null
          source: string
          status: string
        }
        Insert: {
          ai_assessment?: Json | null
          ai_draft_response?: string | null
          ai_generated_at?: string | null
          ai_user_guidance?: string | null
          archived_at?: string | null
          assigned_to?: string | null
          attachment_urls?: string[] | null
          brand: string
          claim_description: string
          created_at?: string
          customer_email: string
          customer_response_requested_at?: string | null
          customer_response_submitted_at?: string | null
          deleted_at?: string | null
          first_name: string
          id?: string
          incident_country?: string | null
          incident_date?: string | null
          invoice_number: string
          last_name: string
          license_plate: string
          mileage_km?: number | null
          model: string
          phone_number?: string | null
          resolved_at?: string | null
          sale_document_name?: string | null
          sale_document_uploaded_at?: string | null
          sale_document_uploaded_by?: string | null
          sale_document_url?: string | null
          source?: string
          status?: string
        }
        Update: {
          ai_assessment?: Json | null
          ai_draft_response?: string | null
          ai_generated_at?: string | null
          ai_user_guidance?: string | null
          archived_at?: string | null
          assigned_to?: string | null
          attachment_urls?: string[] | null
          brand?: string
          claim_description?: string
          created_at?: string
          customer_email?: string
          customer_response_requested_at?: string | null
          customer_response_submitted_at?: string | null
          deleted_at?: string | null
          first_name?: string
          id?: string
          incident_country?: string | null
          incident_date?: string | null
          invoice_number?: string
          last_name?: string
          license_plate?: string
          mileage_km?: number | null
          model?: string
          phone_number?: string | null
          resolved_at?: string | null
          sale_document_name?: string | null
          sale_document_uploaded_at?: string | null
          sale_document_uploaded_by?: string | null
          sale_document_url?: string | null
          source?: string
          status?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      employee_availability: {
        Row: {
          employee_id: string
          id: string
          slots: string[]
          updated_at: string
          weekday: number
        }
        Insert: {
          employee_id: string
          id?: string
          slots?: string[]
          updated_at?: string
          weekday: number
        }
        Update: {
          employee_id?: string
          id?: string
          slots?: string[]
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_availability_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_google_tokens: {
        Row: {
          access_token: string
          calendar_id: string
          created_at: string
          employee_id: string
          expiry_at: string
          google_email: string
          id: string
          refresh_token: string
          scopes: string
          updated_at: string
        }
        Insert: {
          access_token: string
          calendar_id?: string
          created_at?: string
          employee_id: string
          expiry_at: string
          google_email: string
          id?: string
          refresh_token: string
          scopes: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          calendar_id?: string
          created_at?: string
          employee_id?: string
          expiry_at?: string
          google_email?: string
          id?: string
          refresh_token?: string
          scopes?: string
          updated_at?: string
        }
        Relationships: []
      }
      employees: {
        Row: {
          assignment_order: number | null
          created_at: string
          email: string
          id: string
          is_active: boolean
          max_active_claims: number
          name: string
          receives_notifications: boolean
          role: string
          updated_at: string
        }
        Insert: {
          assignment_order?: number | null
          created_at?: string
          email: string
          id?: string
          is_active?: boolean
          max_active_claims?: number
          name: string
          receives_notifications?: boolean
          role?: string
          updated_at?: string
        }
        Update: {
          assignment_order?: number | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          max_active_claims?: number
          name?: string
          receives_notifications?: boolean
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      lookup_attempts: {
        Row: {
          attempted_at: string
          id: string
          ip_address: string
          source: string
          success: boolean
        }
        Insert: {
          attempted_at?: string
          id?: string
          ip_address: string
          source?: string
          success?: boolean
        }
        Update: {
          attempted_at?: string
          id?: string
          ip_address?: string
          source?: string
          success?: boolean
        }
        Relationships: []
      }
      notification_recipients: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          notification_type: string
        }
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          notification_type: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          notification_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_recipients_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      spam_logs: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          is_blocked: boolean
          submitted_data: Json | null
          trigger_reason: string
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          is_blocked?: boolean
          submitted_data?: Json | null
          trigger_reason: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          is_blocked?: boolean
          submitted_data?: Json | null
          trigger_reason?: string
        }
        Relationships: []
      }
      spam_rules: {
        Row: {
          allowed_file_types: string[]
          check_first_equals_last: boolean
          detect_many_digits: boolean
          detect_repeated_chars: boolean
          id: number
          ip_block_duration_hours: number
          max_attempts_per_ip_per_hour: number
          max_claims_per_email_per_day: number
          max_file_size_mb: number
          min_description_length: number
          updated_at: string
        }
        Insert: {
          allowed_file_types?: string[]
          check_first_equals_last?: boolean
          detect_many_digits?: boolean
          detect_repeated_chars?: boolean
          id?: number
          ip_block_duration_hours?: number
          max_attempts_per_ip_per_hour?: number
          max_claims_per_email_per_day?: number
          max_file_size_mb?: number
          min_description_length?: number
          updated_at?: string
        }
        Update: {
          allowed_file_types?: string[]
          check_first_equals_last?: boolean
          detect_many_digits?: boolean
          detect_repeated_chars?: boolean
          id?: number
          ip_block_duration_hours?: number
          max_attempts_per_ip_per_hour?: number
          max_claims_per_email_per_day?: number
          max_file_size_mb?: number
          min_description_length?: number
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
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
      cleanup_old_lookup_attempts: { Args: never; Returns: undefined }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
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
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
    },
  },
} as const
