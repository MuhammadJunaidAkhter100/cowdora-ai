export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instanciate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          points_reward: number
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          points_reward?: number
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          points_reward?: number
          title?: string
        }
        Relationships: []
      }
      ai_suggestions: {
        Row: {
          action: string
          confidence: number
          created_at: string
          description: string
          id: string
          metadata: Json
          priority: string
          status: string
          stream_id: string | null
          streamer_id: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          action?: string
          confidence?: number
          created_at?: string
          description: string
          id?: string
          metadata?: Json
          priority?: string
          status?: string
          stream_id?: string | null
          streamer_id: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          action?: string
          confidence?: number
          created_at?: string
          description?: string
          id?: string
          metadata?: Json
          priority?: string
          status?: string
          stream_id?: string | null
          streamer_id?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_daily_active_viewers: {
        Row: {
          bucket_date: string
          created_at: string
          id: string
          streamer_id: string
          user_id: string
        }
        Insert: {
          bucket_date: string
          created_at?: string
          id?: string
          streamer_id: string
          user_id: string
        }
        Update: {
          bucket_date?: string
          created_at?: string
          id?: string
          streamer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics_sentiment_agg: {
        Row: {
          avg_sentiment: number
          bucket_start: string
          created_at: string
          granularity: string
          id: string
          msg_count: number
          streamer_id: string
          updated_at: string
        }
        Insert: {
          avg_sentiment?: number
          bucket_start: string
          created_at?: string
          granularity?: string
          id?: string
          msg_count?: number
          streamer_id: string
          updated_at?: string
        }
        Update: {
          avg_sentiment?: number
          bucket_start?: string
          created_at?: string
          granularity?: string
          id?: string
          msg_count?: number
          streamer_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_stream_minute_counts: {
        Row: {
          event_count: number
          minute_start: string
          msg_count: number
          stream_id: string
        }
        Insert: {
          event_count?: number
          minute_start: string
          msg_count?: number
          stream_id: string
        }
        Update: {
          event_count?: number
          minute_start?: string
          msg_count?: number
          stream_id?: string
        }
        Relationships: []
      }
      analytics_stream_summaries: {
        Row: {
          created_at: string
          duration_seconds: number
          ended_at: string | null
          events_count: number
          last_event_at: string | null
          messages_count: number
          points_total: number
          started_at: string
          stream_id: string
          streamer_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          events_count?: number
          last_event_at?: string | null
          messages_count?: number
          points_total?: number
          started_at: string
          stream_id: string
          streamer_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          events_count?: number
          last_event_at?: string | null
          messages_count?: number
          points_total?: number
          started_at?: string
          stream_id?: string
          streamer_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_viewer_first_seen: {
        Row: {
          created_at: string
          first_seen: string
          streamer_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          first_seen: string
          streamer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          first_seen?: string
          streamer_id?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          sentiment_confidence: number | null
          sentiment_label: string | null
          sentiment_score: number | null
          stream_id: string
          user_id: string
          username: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          sentiment_confidence?: number | null
          sentiment_label?: string | null
          sentiment_score?: number | null
          stream_id: string
          user_id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          sentiment_confidence?: number | null
          sentiment_label?: string | null
          sentiment_score?: number | null
          stream_id?: string
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "analytics_stream_comparisons"
            referencedColumns: ["stream_id"]
          },
          {
            foreignKeyName: "chat_messages_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_widgets: {
        Row: {
          layout: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          layout?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          layout?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      engagement_events: {
        Row: {
          created_at: string
          id: string
          metadata: Json
          points_awarded: number
          stream_id: string | null
          streamer_id: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json
          points_awarded?: number
          stream_id?: string | null
          streamer_id: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json
          points_awarded?: number
          stream_id?: string | null
          streamer_id?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "engagement_events_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "analytics_stream_comparisons"
            referencedColumns: ["stream_id"]
          },
          {
            foreignKeyName: "engagement_events_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engagement_events_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      external_identities: {
        Row: {
          created_at: string
          external_user_id: string
          id: string
          provider: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          external_user_id: string
          id?: string
          provider: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          external_user_id?: string
          id?: string
          provider?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      insights_reports: {
        Row: {
          created_at: string
          id: string
          period_end: string
          period_start: string
          storage_path: string
          streamer_id: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          period_end: string
          period_start: string
          storage_path: string
          streamer_id: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          period_end?: string
          period_start?: string
          storage_path?: string
          streamer_id?: string
          title?: string
        }
        Relationships: []
      }
      oauth_states: {
        Row: {
          created_at: string
          provider: string
          state: string
          user_id: string
        }
        Insert: {
          created_at?: string
          provider?: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          provider?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      poll_votes: {
        Row: {
          choice: string
          created_at: string
          id: string
          poll_id: string
          user_id: string
        }
        Insert: {
          choice: string
          created_at?: string
          id?: string
          poll_id: string
          user_id: string
        }
        Update: {
          choice?: string
          created_at?: string
          id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: []
      }
      polls: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          options: Json
          question: string
          results: Json
          stream_id: string | null
          streamer_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          options?: Json
          question: string
          results?: Json
          stream_id?: string | null
          streamer_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          options?: Json
          question?: string
          results?: Json
          stream_id?: string | null
          streamer_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "analytics_stream_comparisons"
            referencedColumns: ["stream_id"]
          },
          {
            foreignKeyName: "polls_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reward_redemptions: {
        Row: {
          created_at: string
          id: string
          reward_id: string
          status: string
          stream_id: string | null
          viewer_user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          reward_id: string
          status?: string
          stream_id?: string | null
          viewer_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reward_id?: string
          status?: string
          stream_id?: string | null
          viewer_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_redemptions_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "analytics_stream_comparisons"
            referencedColumns: ["stream_id"]
          },
          {
            foreignKeyName: "reward_redemptions_stream_id_fkey"
            columns: ["stream_id"]
            isOneToOne: false
            referencedRelation: "streams"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          cost_points: number
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          streamer_id: string
          title: string
          updated_at: string
          webhook_url: string | null
        }
        Insert: {
          cost_points: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          streamer_id: string
          title: string
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          cost_points?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          streamer_id?: string
          title?: string
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rewards_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      streamers: {
        Row: {
          channel_name: string | null
          created_at: string
          id: string
          settings: Json
          twitch_user_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          channel_name?: string | null
          created_at?: string
          id?: string
          settings?: Json
          twitch_user_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          channel_name?: string | null
          created_at?: string
          id?: string
          settings?: Json
          twitch_user_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      streams: {
        Row: {
          category: string | null
          created_at: string
          ended_at: string | null
          id: string
          is_live: boolean
          started_at: string
          streamer_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          is_live?: boolean
          started_at?: string
          streamer_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          is_live?: boolean
          started_at?: string
          streamer_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "streams_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      twitch_connections: {
        Row: {
          access_token: string
          broadcaster_id: string
          created_at: string
          display_name: string | null
          expires_at: string
          login: string | null
          refresh_token: string
          scope: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          broadcaster_id: string
          created_at?: string
          display_name?: string | null
          expires_at: string
          login?: string | null
          refresh_token: string
          scope?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          broadcaster_id?: string
          created_at?: string
          display_name?: string | null
          expires_at?: string
          login?: string | null
          refresh_token?: string
          scope?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      viewer_achievements: {
        Row: {
          achievement_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          achievement_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          achievement_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "viewer_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      viewers: {
        Row: {
          badges: string[]
          created_at: string
          display_name: string | null
          id: string
          level: number
          loyalty_points: number
          updated_at: string
          user_id: string
        }
        Insert: {
          badges?: string[]
          created_at?: string
          display_name?: string | null
          id?: string
          level?: number
          loyalty_points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          badges?: string[]
          created_at?: string
          display_name?: string | null
          id?: string
          level?: number
          loyalty_points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webhook_dispatches: {
        Row: {
          created_at: string
          id: string
          payload: Json
          redemption_id: string | null
          status: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          payload: Json
          redemption_id?: string | null
          status?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: Json
          redemption_id?: string | null
          status?: string
          url?: string
        }
        Relationships: []
      }
    }
    Views: {
      analytics_cohorts_weekly: {
        Row: {
          cohort_week: string | null
          retained_1w: number | null
          size: number | null
          streamer_id: string | null
        }
        Relationships: []
      }
      analytics_peaks: {
        Row: {
          peak_event_minute: string | null
          peak_events_per_min: number | null
          peak_messages_per_min: number | null
          peak_msg_minute: string | null
          stream_id: string | null
          streamer_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "streams_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_stream_comparisons: {
        Row: {
          duration_delta: number | null
          duration_seconds: number | null
          events_count: number | null
          events_delta: number | null
          messages_count: number | null
          messages_delta: number | null
          points_delta: number | null
          points_total: number | null
          prev_stream_id: string | null
          stream_id: string | null
          streamer_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "streams_streamer_id_fkey"
            columns: ["streamer_id"]
            isOneToOne: false
            referencedRelation: "streamers"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_viewer_journey: {
        Row: {
          active_days: number | null
          first_seen: string | null
          last_event_at: string | null
          last_seen: string | null
          sessions: number | null
          streamer_id: string | null
          total_points: number | null
          user_id: string | null
        }
        Relationships: []
      }
      analytics_viewer_retention: {
        Row: {
          bucket_date: string | null
          dau: number | null
          returning_7d: number | null
          streamer_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      award_achievement: {
        Args: { _user: string; _key: string }
        Returns: undefined
      }
      award_viewer_engagement_points: {
        Args: {
          p_user_id: string
          p_streamer_id: string
          p_stream_id: string
          p_event_type: string
          p_points?: number
        }
        Returns: undefined
      }
      get_analytics_cohorts_weekly: {
        Args: { p_streamer_id: string }
        Returns: {
          cohort_week: string
          size: number
          retained_1w: number
        }[]
      }
      get_analytics_minute_counts: {
        Args: { p_stream_id: string }
        Returns: {
          minute_start: string
          msg_count: number
          event_count: number
        }[]
      }
      get_analytics_peaks: {
        Args: { p_streamer_id: string }
        Returns: {
          peak_msg_minute: string
          peak_messages_per_min: number
          peak_event_minute: string
          peak_events_per_min: number
          stream_id: string
        }[]
      }
      get_analytics_stream_comparisons: {
        Args: { p_streamer_id: string }
        Returns: {
          stream_id: string
          prev_stream_id: string
          duration_seconds: number
          duration_delta: number
          messages_count: number
          messages_delta: number
          events_count: number
          events_delta: number
          points_total: number
          points_delta: number
        }[]
      }
      get_analytics_viewer_journey: {
        Args: { p_streamer_id: string; p_limit?: number }
        Returns: {
          user_id: string
          first_seen: string
          last_seen: string
          active_days: number
          sessions: number
          total_points: number
          last_event_at: string
        }[]
      }
      get_analytics_viewer_retention: {
        Args: { p_streamer_id: string }
        Returns: {
          bucket_date: string
          dau: number
          returning_7d: number
        }[]
      }
      get_leaderboard_for_streamer: {
        Args: { p_streamer_id: string; p_limit?: number }
        Returns: {
          user_id: string
          points: number
          name: string
        }[]
      }
      get_public_leaderboard_for_active_stream: {
        Args: { p_streamer_id: string; p_limit?: number }
        Returns: {
          user_id: string
          points: number
          name: string
        }[]
      }
      get_public_leaderboard_for_streamer: {
        Args: { p_streamer_id: string; p_limit?: number }
        Returns: {
          user_id: string
          points: number
          name: string
        }[]
      }
      get_viewer_insights_for_active_stream: {
        Args: { p_streamer_id: string }
        Returns: {
          total_messages: number
          unique_chatters: number
          points_total: number
          messages_per_min: number
          active_viewers_today: number
        }[]
      }
      has_role: {
        Args: {
          _user_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
