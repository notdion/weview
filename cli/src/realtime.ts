import { createClient } from "@supabase/supabase-js";

interface RealtimeOptions {
  supabaseUrl: string;
  supabaseKey: string;
  sessionId: string;
  onNewComment: (comment: {
    id: string;
    text: string;
    path: string;
    x: number;
    y: number;
    unresolved: boolean;
    screenshot_url?: string | null;
  }) => void;
  onCommentResolved: (comment: {
    id: string;
    text: string;
    unresolved: boolean;
  }) => void;
  onNewLog: (log: {
    id: string;
    type: string;
    message: string;
    metadata?: unknown;
  }) => void;
}

export function setupRealtime(options: RealtimeOptions) {
  const {
    supabaseUrl,
    supabaseKey,
    sessionId,
    onNewComment,
    onCommentResolved,
    onNewLog,
  } = options;

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Subscribe to new comments
  const commentChannel = supabase
    .channel(`cli-comments-${sessionId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "comments",
        filter: `session_id=eq.${sessionId}`,
      },
      (payload) => {
        onNewComment(payload.new as Parameters<typeof onNewComment>[0]);
      }
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "comments",
        filter: `session_id=eq.${sessionId}`,
      },
      (payload) => {
        const updated = payload.new as Parameters<typeof onCommentResolved>[0];
        onCommentResolved(updated);
      }
    )
    .subscribe();

  // Subscribe to session logs
  const logChannel = supabase
    .channel(`cli-logs-${sessionId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "session_logs",
        filter: `session_id=eq.${sessionId}`,
      },
      (payload) => {
        onNewLog(payload.new as Parameters<typeof onNewLog>[0]);
      }
    )
    .subscribe();

  return {
    close: () => {
      supabase.removeChannel(commentChannel);
      supabase.removeChannel(logChannel);
    },
  };
}
