"use client";

import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";
import type { Database } from "@/lib/database.types";

type Comment = Database["public"]["Tables"]["comments"]["Row"];

interface LiveFeedProps {
  sessionId: string;
  onResolve?: (commentId: string) => void;
}

export default function LiveFeed({ sessionId, onResolve }: LiveFeedProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchComments() {
      const { data, error } = await supabase
        .from("comments")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setComments(data);
      }
      setLoading(false);
    }

    fetchComments();

    // Subscribe to realtime comments
    const channel = supabase
      .channel(`comments-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comments",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setComments((prev) => [payload.new as Comment, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            setComments((prev) =>
              prev.map((c) =>
                c.id === (payload.new as Comment).id
                  ? (payload.new as Comment)
                  : c
              )
            );
          } else if (payload.eventType === "DELETE") {
            setComments((prev) =>
              prev.filter((c) => c.id !== (payload.old as Comment).id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const handleResolve = async (commentId: string) => {
    const comment = comments.find((c) => c.id === commentId);
    if (!comment) return;

    const { error } = await supabase
      .from("comments")
      .update({ unresolved: !comment.unresolved })
      .eq("id", commentId);

    if (!error) {
      onResolve?.(commentId);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-20 bg-[var(--card-bg)] rounded-lg animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (comments.length === 0) {
    return (
      <div className="text-center py-8 text-[var(--muted)]">
        <div className="text-3xl mb-2">&#128172;</div>
        <p>No comments yet. Open the tunnel URL to start reviewing!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2 h-2 bg-[var(--success)] rounded-full animate-pulse" />
        <span className="text-sm text-[var(--muted)]">Live Feed</span>
        <span className="text-xs bg-[var(--accent)]/20 text-[var(--accent)] px-2 py-0.5 rounded-full">
          {comments.filter((c) => c.unresolved).length} unresolved
        </span>
      </div>

      {comments.map((comment) => (
        <div
          key={comment.id}
          className={`bg-[var(--card-bg)] border rounded-lg p-4 transition-colors ${
            comment.unresolved
              ? "border-[var(--warning)]/30"
              : "border-[var(--success)]/30 opacity-60"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-mono text-[var(--accent)]">
                  {comment.path}
                </span>
                <span className="text-xs text-[var(--muted)]">
                  ({comment.x}, {comment.y})
                </span>
              </div>
              <p className="text-sm">{comment.text}</p>
              {comment.screenshot_url && (
                <a
                  href={comment.screenshot_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mt-2 text-xs text-[var(--accent)] hover:underline"
                >
                  &#128247; View Screenshot
                </a>
              )}
              <p className="text-xs text-[var(--muted)] mt-2">
                {new Date(comment.created_at).toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => handleResolve(comment.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                comment.unresolved
                  ? "bg-[var(--success)]/10 text-[var(--success)] hover:bg-[var(--success)]/20"
                  : "bg-[var(--warning)]/10 text-[var(--warning)] hover:bg-[var(--warning)]/20"
              }`}
            >
              {comment.unresolved ? "Resolve" : "Unresolve"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
