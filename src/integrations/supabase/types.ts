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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      auction_state: {
        Row: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_bid?: number
          current_player_id?: string | null
          highest_team_id?: string | null
          id?: number
          previous_bid?: number
          previous_team_id?: string | null
          updated_at?: string
        }
        Update: {
          current_bid?: number
          current_player_id?: string | null
          highest_team_id?: string | null
          id?: number
          previous_bid?: number
          previous_team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "auction_state_current_player_id_fkey"
            columns: ["current_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_state_highest_team_id_fkey"
            columns: ["highest_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_state_previous_team_id_fkey"
            columns: ["previous_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          base_price: number
          created_at: string
          id: string
          name: string
          role: string
          sold_price: number | null
          sold_to_team_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          created_at?: string
          id?: string
          name: string
          role: string
          sold_price?: number | null
          sold_to_team_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          base_price?: number
          created_at?: string
          id?: string
          name?: string
          role?: string
          sold_price?: number | null
          sold_to_team_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_sold_to_team_id_fkey"
            columns: ["sold_to_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          captain: string
          created_at: string
          emoji: string
          id: string
          name: string
          purse: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          captain: string
          created_at?: string
          emoji: string
          id?: string
          name: string
          purse?: number
          updated_at?: string
        }
        Update: {
          captain?: string
          created_at?: string
          emoji?: string
          id?: string
          name?: string
          purse?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      mark_current_player_unsold: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "auction_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      next_auction_player: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "auction_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      place_auction_bid: {
        Args: { p_increment: number; p_team_id: string }
        Returns: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "auction_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sell_current_player: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "auction_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      undo_auction_bid: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_bid: number
          current_player_id: string | null
          highest_team_id: string | null
          id: number
          previous_bid: number
          previous_team_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "auction_state"
          isOneToOne: true
          isSetofReturn: false
        }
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
