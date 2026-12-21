export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      announcements: {
        Row: {
          author_name: string | null;
          author_id: string | null;
          body: string | null;
          created_at: string;
          id: string;
          pinned: boolean;
          title: string;
          updated_at: string;
        };
        Insert: {
          author_name?: string | null;
          author_id?: string | null;
          body?: string | null;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          title: string;
          updated_at?: string;
        };
        Update: {
          author_name?: string | null;
          author_id?: string | null;
          body?: string | null;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          key: string;
          updated_at: string;
          value: string | null;
        };
        Insert: {
          key: string;
          updated_at?: string;
          value?: string | null;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value?: string | null;
        };
        Relationships: [];
      };
      fee_schedules: {
        Row: {
          created_at: string;
          deadline_1: string;
          deadline_2: string;
          deadline_3: string;
          fee_type: string;
          id: string;
          installment_1: number;
          installment_2: number;
          installment_3: number;
          label: string;
          single_amount: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          deadline_1?: string;
          deadline_2?: string;
          deadline_3?: string;
          fee_type: string;
          id?: string;
          installment_1?: number;
          installment_2?: number;
          installment_3?: number;
          label: string;
          single_amount?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deadline_1?: string;
          deadline_2?: string;
          deadline_3?: string;
          fee_type?: string;
          id?: string;
          installment_1?: number;
          installment_2?: number;
          installment_3?: number;
          label?: string;
          single_amount?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      attendance: {
        Row: {
          absent_reason: string | null;
          created_at: string;
          date: string;
          id: string;
          player_id: string;
          recorded_by: string | null;
          status: string;
          team_id: string;
          updated_at: string;
        };
        Insert: {
          absent_reason?: string | null;
          created_at?: string;
          date: string;
          id?: string;
          player_id: string;
          recorded_by?: string | null;
          status: string;
          team_id: string;
          updated_at?: string;
        };
        Update: {
          absent_reason?: string | null;
          created_at?: string;
          date?: string;
          id?: string;
          player_id?: string;
          recorded_by?: string | null;
          status?: string;
          team_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_channels: {
        Row: {
          channel_key: string;
          created_at: string;
          enabled: boolean;
          id: string;
          kind: string;
          status: string;
          team_id: string | null;
          updated_at: string;
        };
        Insert: {
          channel_key: string;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          kind: string;
          status?: string;
          team_id?: string | null;
          updated_at?: string;
        };
        Update: {
          channel_key?: string;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          kind?: string;
          status?: string;
          team_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_channels_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      club_events: {
        Row: {
          created_at: string;
          description: string | null;
          event_date: string;
          id: string;
          kind: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string | null;
          event_date: string;
          id?: string;
          kind?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          event_date?: string;
          id?: string;
          kind?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coach_teams: {
        Row: {
          created_at: string;
          id: string;
          team_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          team_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          team_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      families_meta: {
        Row: {
          created_at: string;
          head_email: string | null;
          head_profile_id: string | null;
          id: string;
          reference_code: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          head_email?: string | null;
          head_profile_id?: string | null;
          id?: string;
          reference_code?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          head_email?: string | null;
          head_profile_id?: string | null;
          id?: string;
          reference_code?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "families_meta_head_profile_id_fkey";
            columns: ["head_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      players: {
        Row: {
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          birth_date: string | null;
          created_at: string;
          family_id: string | null;
          federativa_pdf_url: string | null;
          full_name: string;
          id: string;
          id_document_number: string | null;
          id_document_type: string | null;
          id_document_url: string | null;
          photo_url: string | null;
          team_id: string | null;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          family_id?: string | null;
          federativa_pdf_url?: string | null;
          full_name: string;
          id?: string;
          id_document_number?: string | null;
          id_document_type?: string | null;
          id_document_url?: string | null;
          photo_url?: string | null;
          team_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          family_id?: string | null;
          federativa_pdf_url?: string | null;
          full_name?: string;
          id?: string;
          id_document_number?: string | null;
          id_document_type?: string | null;
          id_document_url?: string | null;
          photo_url?: string | null;
          team_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "players_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families_meta";
            referencedColumns: ["id"];
          },
        ];
      };
      player_teams: {
        Row: {
          created_at: string;
          dorsal: number | null;
          id: string;
          player_id: string;
          team_id: string;
        };
        Insert: {
          created_at?: string;
          dorsal?: number | null;
          id?: string;
          player_id: string;
          team_id: string;
        };
        Update: {
          created_at?: string;
          dorsal?: number | null;
          id?: string;
          player_id?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_teams_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_teams_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      convocatorias: {
        Row: {
          match_id: string | null;
          created_at: string;
          created_by: string | null;
          date: string;
          id: string;
          location: string | null;
          min_players: number | null;
          notes: string | null;
          team_id: string | null;
          time: string | null;
          type: string;
        };
        Insert: {
          match_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          date: string;
          id?: string;
          location?: string | null;
          min_players?: number | null;
          notes?: string | null;
          team_id?: string | null;
          time?: string | null;
          type?: string;
        };
        Update: {
          match_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          date?: string;
          id?: string;
          location?: string | null;
          min_players?: number | null;
          notes?: string | null;
          team_id?: string | null;
          time?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "convocatorias_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      convocatoria_responses: {
        Row: {
          convocatoria_id: string;
          created_at: string;
          id: string;
          notes: string | null;
          player_id: string | null;
          problem_type: string | null;
          status: string;
        };
        Insert: {
          convocatoria_id: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          player_id?: string | null;
          problem_type?: string | null;
          status?: string;
        };
        Update: {
          convocatoria_id?: string;
          created_at?: string;
          id?: string;
          notes?: string | null;
          player_id?: string | null;
          problem_type?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "convocatoria_responses_convocatoria_id_fkey";
            columns: ["convocatoria_id"];
            isOneToOne: false;
            referencedRelation: "convocatorias";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "convocatoria_responses_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      convocatoria_extra_players: {
        Row: {
          convocatoria_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          player_id: string;
        };
        Insert: {
          convocatoria_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          player_id: string;
        };
        Update: {
          convocatoria_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "convocatoria_extra_players_convocatoria_id_fkey";
            columns: ["convocatoria_id"];
            isOneToOne: false;
            referencedRelation: "convocatorias";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "convocatoria_extra_players_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      equipment_sizes: {
        Row: {
          backpack_size: string | null;
          hoodie_size: string | null;
          player_id: string;
          polo_size: string | null;
          reversible_size: string | null;
          tracksuit_size: string | null;
          updated_at: string;
        };
        Insert: {
          backpack_size?: string | null;
          hoodie_size?: string | null;
          player_id: string;
          polo_size?: string | null;
          reversible_size?: string | null;
          tracksuit_size?: string | null;
          updated_at?: string;
        };
        Update: {
          backpack_size?: string | null;
          hoodie_size?: string | null;
          player_id?: string;
          polo_size?: string | null;
          reversible_size?: string | null;
          tracksuit_size?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "equipment_sizes_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: true;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          competition: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          is_home: boolean;
          is_provisional: boolean;
          match_date: string;
          match_number: string | null;
          match_time: string | null;
          notes: string | null;
          opponent: string;
          phase: string | null;
          schedule_changed_at: string | null;
          status: string;
          team_id: string;
          updated_at: string;
          updated_by: string | null;
          venue: string | null;
          venue_address: string | null;
        };
        Insert: {
          competition?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_home?: boolean;
          is_provisional?: boolean;
          match_date: string;
          match_number?: string | null;
          match_time?: string | null;
          notes?: string | null;
          opponent: string;
          phase?: string | null;
          schedule_changed_at?: string | null;
          status?: string;
          team_id: string;
          updated_at?: string;
          updated_by?: string | null;
          venue?: string | null;
          venue_address?: string | null;
        };
        Update: {
          competition?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_home?: boolean;
          is_provisional?: boolean;
          match_date?: string;
          match_number?: string | null;
          match_time?: string | null;
          notes?: string | null;
          opponent?: string;
          phase?: string | null;
          schedule_changed_at?: string | null;
          status?: string;
          team_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          venue?: string | null;
          venue_address?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "matches_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      match_schedule_changes: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          id: string;
          match_id: string;
          new_date: string | null;
          new_time: string | null;
          new_venue: string | null;
          notified_at: string | null;
          old_date: string | null;
          old_time: string | null;
          old_venue: string | null;
        };
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          id?: string;
          match_id: string;
          new_date?: string | null;
          new_time?: string | null;
          new_venue?: string | null;
          notified_at?: string | null;
          old_date?: string | null;
          old_time?: string | null;
          old_venue?: string | null;
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          id?: string;
          match_id?: string;
          new_date?: string | null;
          new_time?: string | null;
          new_venue?: string | null;
          notified_at?: string | null;
          old_date?: string | null;
          old_time?: string | null;
          old_venue?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "match_schedule_changes_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          updated_at: string;
          user_agent: string | null;
          user_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          season: string | null;
          fee_type: string | null;
          installment_no: number | null;
          due_date: string | null;
          amount: number;
          created_at: string;
          family_id: string | null;
          id: string;
          paid_at: string | null;
          period: string;
          player_id: string | null;
          player_name: string | null;
          receipt_url: string | null;
          status: string;
        };
        Insert: {
          season?: string | null;
          fee_type?: string | null;
          installment_no?: number | null;
          due_date?: string | null;
          amount?: number;
          created_at?: string;
          family_id?: string | null;
          id?: string;
          paid_at?: string | null;
          period?: string;
          player_id?: string | null;
          player_name?: string | null;
          receipt_url?: string | null;
          status?: string;
        };
        Update: {
          season?: string | null;
          fee_type?: string | null;
          installment_no?: number | null;
          due_date?: string | null;
          amount?: number;
          created_at?: string;
          family_id?: string | null;
          id?: string;
          paid_at?: string | null;
          period?: string;
          player_id?: string | null;
          player_name?: string | null;
          receipt_url?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      payment_plans: {
        Row: {
          player_id: string;
          season: string;
          plan: string;
          installment_due_dates: string[] | null;
          confirmed_by: string | null;
          confirmed_at: string;
        };
        Insert: {
          player_id: string;
          season: string;
          plan: string;
          installment_due_dates?: string[] | null;
          confirmed_by?: string | null;
          confirmed_at?: string;
        };
        Update: {
          player_id?: string;
          season?: string;
          plan?: string;
          installment_due_dates?: string[] | null;
          confirmed_by?: string | null;
          confirmed_at?: string;
        };
        Relationships: [];
      };
      payment_receipts: {
        Row: {
          id: string;
          payment_id: string;
          file_path: string;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          payment_id: string;
          file_path: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          payment_id?: string;
          file_path?: string;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      registrations: {
        Row: {
          requested_role: string | null;
          requested_team_id: string | null;
          player_id: string | null;
          auth_data_sharing: boolean | null;
          auth_image: boolean | null;
          auth_medical: boolean | null;
          auth_travel: boolean | null;
          birth_date: string | null;
          created_at: string;
          dni_back_status: string | null;
          dni_back_url: string | null;
          dni_front_status: string | null;
          dni_front_url: string | null;
          doc_number: string | null;
          doc_status: string;
          doc_type: string | null;
          email: string | null;
          family_id: string | null;
          federativa_pdf_url: string | null;
          federativa_status: string | null;
          full_name: string;
          id: string;
          parent_registration_id: string | null;
          phone: string | null;
          photo_status: string | null;
          photo_url: string | null;
          reject_reason: string | null;
          signature_status: string | null;
          signature_url: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          requested_role?: string | null;
          requested_team_id?: string | null;
          player_id?: string | null;
          auth_data_sharing?: boolean | null;
          auth_image?: boolean | null;
          auth_medical?: boolean | null;
          auth_travel?: boolean | null;
          birth_date?: string | null;
          created_at?: string;
          dni_back_status?: string | null;
          dni_back_url?: string | null;
          dni_front_status?: string | null;
          dni_front_url?: string | null;
          doc_number?: string | null;
          doc_status?: string;
          doc_type?: string | null;
          email?: string | null;
          family_id?: string | null;
          federativa_pdf_url?: string | null;
          federativa_status?: string | null;
          full_name: string;
          id?: string;
          parent_registration_id?: string | null;
          phone?: string | null;
          photo_status?: string | null;
          photo_url?: string | null;
          reject_reason?: string | null;
          signature_status?: string | null;
          signature_url?: string | null;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          requested_role?: string | null;
          requested_team_id?: string | null;
          player_id?: string | null;
          auth_data_sharing?: boolean | null;
          auth_image?: boolean | null;
          auth_medical?: boolean | null;
          auth_travel?: boolean | null;
          birth_date?: string | null;
          created_at?: string;
          dni_back_status?: string | null;
          dni_back_url?: string | null;
          dni_front_status?: string | null;
          dni_front_url?: string | null;
          doc_number?: string | null;
          doc_status?: string;
          doc_type?: string | null;
          email?: string | null;
          family_id?: string | null;
          federativa_pdf_url?: string | null;
          federativa_status?: string | null;
          full_name?: string;
          id?: string;
          parent_registration_id?: string | null;
          phone?: string | null;
          photo_status?: string | null;
          photo_url?: string | null;
          reject_reason?: string | null;
          signature_status?: string | null;
          signature_url?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      private_messages: {
        Row: {
          created_at: string;
          id: string;
          is_read: boolean;
          message_text: string;
          receiver_family_id: string;
          sender_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message_text: string;
          receiver_family_id: string;
          sender_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message_text?: string;
          receiver_family_id?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "private_messages_receiver_family_id_fkey";
            columns: ["receiver_family_id"];
            isOneToOne: false;
            referencedRelation: "families_meta";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          first_name: string | null;
          last_name: string | null;
          avatar_url: string | null;
          birth_date: string | null;
          created_at: string;
          doc_number: string | null;
          doc_type: string | null;
          email: string;
          full_name: string | null;
          id: string;
          phone: string | null;
          updated_at: string;
          username: string | null;
        };
        Insert: {
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          doc_number?: string | null;
          doc_type?: string | null;
          email: string;
          full_name?: string | null;
          id: string;
          phone?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          first_name?: string | null;
          last_name?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          doc_number?: string | null;
          doc_type?: string | null;
          email?: string;
          full_name?: string | null;
          id?: string;
          phone?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      provisioned_credentials: {
        Row: {
          expires_at: string;
          child_name: string | null;
          created_at: string;
          created_by: string | null;
          family_id: string | null;
          id: string;
          player_id: string | null;
          temp_password: string | null;
          used: boolean;
          user_id: string | null;
          username: string;
        };
        Insert: {
          expires_at?: string;
          child_name?: string | null;
          created_at?: string;
          created_by?: string | null;
          family_id?: string | null;
          id?: string;
          player_id?: string | null;
          temp_password?: string | null;
          used?: boolean;
          user_id?: string | null;
          username: string;
        };
        Update: {
          expires_at?: string;
          child_name?: string | null;
          created_at?: string;
          created_by?: string | null;
          family_id?: string | null;
          id?: string;
          player_id?: string | null;
          temp_password?: string | null;
          used?: boolean;
          user_id?: string | null;
          username?: string;
        };
        Relationships: [];
      };
      standings: {
        Row: {
          id: string;
          losses: number;
          opponent_name: string;
          points: number;
          position: number;
          team_id: string;
          updated_at: string;
          wins: number;
        };
        Insert: {
          id?: string;
          losses?: number;
          opponent_name: string;
          points?: number;
          position?: number;
          team_id: string;
          updated_at?: string;
          wins?: number;
        };
        Update: {
          id?: string;
          losses?: number;
          opponent_name?: string;
          points?: number;
          position?: number;
          team_id?: string;
          updated_at?: string;
          wins?: number;
        };
        Relationships: [
          {
            foreignKeyName: "standings_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      team_messages: {
        Row: {
          channel_type: string;
          created_at: string;
          id: string;
          message_text: string;
          sender_id: string;
          sender_name: string;
          team_id: string | null;
        };
        Insert: {
          channel_type: string;
          created_at?: string;
          id?: string;
          message_text: string;
          sender_id: string;
          sender_name: string;
          team_id?: string | null;
        };
        Update: {
          channel_type?: string;
          created_at?: string;
          id?: string;
          message_text?: string;
          sender_id?: string;
          sender_name?: string;
          team_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "team_messages_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          age_category: string | null;
          category: string;
          created_at: string;
          id: string;
          name: string;
          travels: boolean;
          updated_at: string;
        };
        Insert: {
          age_category?: string | null;
          category: string;
          created_at?: string;
          id?: string;
          name: string;
          travels?: boolean;
          updated_at?: string;
        };
        Update: {
          age_category?: string | null;
          category?: string;
          created_at?: string;
          id?: string;
          name?: string;
          travels?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_family_children: {
        Args: { _payload: Json };
        Returns: Json;
      };
      add_payment_receipt: {
        Args: { _payment_id: string; _path: string };
        Returns: undefined;
      };
      can_access_channel: {
        Args: { _channel: string; _team_id: string | null };
        Returns: boolean;
      };
      chat_channel_open: {
        Args: { _kind: string; _team_id: string | null };
        Returns: boolean;
      };
      choose_payment_plan: {
        Args: { _player_id: string; _season: string; _plan: string };
        Returns: undefined;
      };
      clear_my_provisioned_password: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      complete_registration: {
        Args: { _payload: Json };
        Returns: Json;
      };
      compute_family_reference_code: {
        Args: { _family_id: string };
        Returns: string;
      };
      derive_age_category: { Args: { _category: string }; Returns: string };
      emit_season_fees: {
        Args: { _season: string; _due_dates: string[]; _player_ids?: string[] | null };
        Returns: number;
      };
      has_adult_pin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      list_players_for_doubling: {
        Args: { _convocatoria_id: string };
        Returns: {
          id: string;
          full_name: string;
          team_id: string | null;
          team_name: string | null;
        }[];
      };
      match_notification_recipients: {
        Args: { _team_id: string };
        Returns: { user_id: string }[];
      };
      purge_expired_credentials: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      register_push_subscription: {
        Args: { _endpoint: string; _p256dh: string; _auth: string; _user_agent?: string | null };
        Returns: undefined;
      };
      reset_adult_pin: {
        Args: { _family_id: string };
        Returns: undefined;
      };
      set_adult_pin: {
        Args: { _new_pin: string; _current_pin?: string | null };
        Returns: undefined;
      };
      set_player_dorsal: {
        Args: { _player_id: string; _team_id: string; _dorsal: number };
        Returns: undefined;
      };
      unregister_push_subscription: {
        Args: { _endpoint: string };
        Returns: undefined;
      };
      verify_adult_pin: {
        Args: { _pin: string };
        Returns: string;
      };
    };
    Enums: {
      app_role: "admin" | "coach" | "parent" | "player" | "family" | "senior" | "staff";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "coach", "parent", "player", "family", "senior", "staff"],
    },
  },
} as const;
