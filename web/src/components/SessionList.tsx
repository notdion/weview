"use client";

import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Database } from "@/lib/database.types";

type Session = Database["public"]["Tables"]["sessions"]["Row"];

interface SessionListProps {
  userId: string;
}

export default function SessionList({ userId }: SessionListProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSessions() {
      const { data, error } = await supabase
        .from("sessions")
        .select("*")
        .eq("host_user_id", userId)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setSessions(data);
      }
      setLoading(false);
    }

    fetchSessions();

    // Subscribe to realtime updates on sessions
    const channel = supabase
      .channel("sessions-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sessions",
          filter: `host_user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setSessions((prev) => [payload.new as Session, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === (payload.new as Session).id
                  ? (payload.new as Session)
                  : s
              )
            );
          } else if (payload.eventType === "DELETE") {
            setSessions((prev) =>
              prev.filter((s) => s.id !== (payload.old as Session).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="text-center py-12 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl">
        <div className="text-4xl mb-4">&#128269;</div>
        <h3 className="text-lg font-medium">No sessions yet</h3>
        <p className="text-[var(--muted)] mt-1">
          Start the CLI tool to create your first review session
        </p>
        <code className="mt-4 inline-block bg-[var(--background)] px-4 py-2 rounded-lg text-sm text-[var(--accent)]">
          npx peerreview start 3000
        </code>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map((session) => (
        <Link
          key={session.id}
          href={`/session/${session.id}`}
          className="block bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-5 hover:border-[var(--accent)] transition-colors"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-lg">{session.project_name}</h3>
              <p className="text-[var(--muted)] text-sm mt-1">
                {session.tunnel_url || "No tunnel URL"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium ${
                  session.status === "active"
                    ? "bg-[var(--success)]/20 text-[var(--success)]"
                    : session.status === "paused"
                    ? "bg-[var(--warning)]/20 text-[var(--warning)]"
                    : "bg-[var(--muted)]/20 text-[var(--muted)]"
                }`}
              >
                {session.status}
              </span>
              <span className="text-[var(--muted)] text-xs">
                {new Date(session.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
