import { createSupabaseServerClient } from "@/lib/supabase-server";
import { redirect } from "next/navigation";
import SessionList from "@/components/SessionList";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="border-b border-[var(--card-border)] bg-[var(--card-bg)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/dashboard" className="text-xl font-bold">
            Peer<span className="text-[var(--accent)]">Review</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/settings"
              className="text-sm text-[var(--muted)] hover:text-white transition-colors"
            >
              Settings
            </Link>
            <div className="flex items-center gap-2">
              {profile?.avatar_url && (
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="w-8 h-8 rounded-full"
                />
              )}
              <span className="text-sm font-medium">
                {profile?.username || user.email}
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">Review Sessions</h1>
            <p className="text-[var(--muted)] mt-1">
              Manage your active and past review sessions
            </p>
          </div>
        </div>

        <SessionList userId={user.id} />
      </main>
    </div>
  );
}
