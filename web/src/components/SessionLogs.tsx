"use client";

import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import type { Database } from "@/lib/database.types";

type SessionLog = Database["public"]["Tables"]["session_logs"]["Row"];

interface SessionLogsProps {
  sessionId: string;
}

export default function SessionLogs({ sessionId }: SessionLogsProps) {
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLogs() {
      const { data, error } = await supabase
        .from("session_logs")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (!error && data) {
        setLogs(data);
      }
      setLoading(false);
    }

    fetchLogs();

    // Subscribe to realtime logs
    const channel = supabase
      .channel(`session-logs-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "session_logs",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          setLogs((prev) => [payload.new as SessionLog, ...prev].slice(0, 50));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  if (loading) {
    return <div className="animate-pulse h-40 bg-[var(--card-bg)] rounded-lg" />;
  }

  if (logs.length === 0) {
    return (
      <div className="text-center py-6 text-[var(--muted)] text-sm">
        No logs captured yet.
      </div>
    );
  }

  const typeColors: Record<string, string> = {
    console_error: "text-[var(--danger)]",
    network_error: "text-[var(--danger)]",
    warning: "text-[var(--warning)]",
    info: "text-[var(--accent)]",
  };

  const typeLabels: Record<string, string> = {
    console_error: "CONSOLE",
    network_error: "NETWORK",
    warning: "WARN",
    info: "INFO",
  };

  return (
    <div className="bg-[var(--background)] border border-[var(--card-border)] rounded-lg overflow-hidden">
      <div className="p-3 border-b border-[var(--card-border)] flex items-center gap-2">
        <div className="w-2 h-2 bg-[var(--danger)] rounded-full animate-pulse" />
        <span className="text-sm font-medium">Error & Network Logs</span>
      </div>
      <div className="max-h-80 overflow-y-auto font-mono text-xs p-3 space-y-1">
        {logs.map((log) => (
          <div key={log.id} className="flex gap-2">
            <span className="text-[var(--muted)] shrink-0">
              {new Date(log.created_at).toLocaleTimeString()}
            </span>
            <span
              className={`shrink-0 font-bold ${
                typeColors[log.type] || "text-[var(--muted)]"
              }`}
            >
              [{typeLabels[log.type] || log.type}]
            </span>
            <span className="break-all">{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
