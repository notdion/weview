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
      profiles: {
        Row: {
          id: string;
          username: string | null;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      sessions: {
        Row: {
          id: string;
          host_user_id: string;
          project_name: string;
          status: string;
          tunnel_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          host_user_id: string;
          project_name: string;
          status?: string;
          tunnel_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          host_user_id?: string;
          project_name?: string;
          status?: string;
          tunnel_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      comments: {
        Row: {
          id: string;
          session_id: string;
          user_id: string | null;
          x: number;
          y: number;
          text: string;
          path: string;
          unresolved: boolean;
          screenshot_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id?: string | null;
          x: number;
          y: number;
          text: string;
          path: string;
          unresolved?: boolean;
          screenshot_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string | null;
          x?: number;
          y?: number;
          text?: string;
          path?: string;
          unresolved?: boolean;
          screenshot_url?: string | null;
          created_at?: string;
        };
      };
      session_logs: {
        Row: {
          id: string;
          session_id: string;
          type: string;
          message: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          type: string;
          message: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          type?: string;
          message?: string;
          metadata?: Json | null;
          created_at?: string;
        };
      };
      cli_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          name: string;
          created_at: string;
          last_used_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          name?: string;
          created_at?: string;
          last_used_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          token?: string;
          name?: string;
          created_at?: string;
          last_used_at?: string | null;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
  };
}
