import { createSupabaseServerClient } from "@/lib/supabase-server";
import { notFound } from "next/navigation";
import Link from "next/link";
import LiveFeed from "@/components/LiveFeed";
import SessionLogs from "@/components/SessionLogs";

interface SessionPageProps {
  params: Promise<{ id: string }>;
}

export default async function SessionPage({ params }: SessionPageProps) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: session, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !session) {
    notFound();
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, avatar_url")
    .eq("id", session.host_user_id)
    .single();

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="border-b border-[var(--card-border)] bg-[var(--card-bg)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-xl font-bold">
              Peer<span className="text-[var(--accent)]">Review</span>
            </Link>
            <span className="text-[var(--muted)]">/</span>
            <span className="text-sm">{session.project_name}</span>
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
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Session Info Card */}
        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="text-xs text-[var(--muted)] uppercase tracking-wider">
                Project
              </label>
              <p className="font-semibold mt-1">{session.project_name}</p>
            </div>
            <div>
              <label className="text-xs text-[var(--muted)] uppercase tracking-wider">
                Host
              </label>
              <div className="flex items-center gap-2 mt-1">
                {profile?.avatar_url && (
                  <img
                    src={profile.avatar_url}
                    alt=""
                    className="w-5 h-5 rounded-full"
                  />
                )}
                <p className="font-semibold">{profile?.username || "Unknown"}</p>
              </div>
            </div>
            <div>
              <label className="text-xs text-[var(--muted)] uppercase tracking-wider">
                Tunnel URL
              </label>
              {session.tunnel_url ? (
                <a
                  href={session.tunnel_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block mt-1 text-[var(--accent)] hover:underline truncate"
                >
                  {session.tunnel_url}
                </a>
              ) : (
                <p className="text-[var(--muted)] mt-1">Not connected</p>
              )}
            </div>
          </div>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <h2 className="text-lg font-semibold mb-4">Comments</h2>
            <LiveFeed sessionId={session.id} />
          </div>
          <div>
            <h2 className="text-lg font-semibold mb-4">Logs</h2>
            <SessionLogs sessionId={session.id} />
          </div>
        </div>
      </main>
    </div>
  );
}
