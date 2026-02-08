"use client";

import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { useEffect, useState } from "react";

interface CliToken {
  id: string;
  token: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
}

export default function SettingsPage() {
  const [tokens, setTokens] = useState<CliToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [tokenName, setTokenName] = useState("");

  useEffect(() => {
    fetchTokens();
  }, []);

  async function fetchTokens() {
    const { data, error } = await supabase
      .from("cli_tokens")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setTokens(data);
    }
    setLoading(false);
  }

  async function generateToken() {
    setGenerating(true);

    const response = await fetch("/api/auth/cli-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: tokenName || "CLI Token" }),
    });

    if (response.ok) {
      const data = await response.json();
      setTokens((prev) => [data.token, ...prev]);
      setTokenName("");
    }

    setGenerating(false);
  }

  async function deleteToken(id: string) {
    const { error } = await supabase
      .from("cli_tokens")
      .delete()
      .eq("id", id);

    if (!error) {
      setTokens((prev) => prev.filter((t) => t.id !== id));
    }
  }

  function copyToClipboard(token: string) {
    navigator.clipboard.writeText(token);
    setCopied(token);
    setTimeout(() => setCopied(null), 2000);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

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
              href="/dashboard"
              className="text-sm text-[var(--muted)] hover:text-white transition-colors"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold mb-8">Settings</h1>

        {/* CLI Tokens Section */}
        <section className="mb-12">
          <h2 className="text-lg font-semibold mb-2">CLI API Tokens</h2>
          <p className="text-[var(--muted)] text-sm mb-6">
            Generate tokens to authenticate the PeerReview CLI tool. Run{" "}
            <code className="bg-[var(--card-bg)] px-2 py-0.5 rounded text-[var(--accent)]">
              peerreview login
            </code>{" "}
            and paste your token.
          </p>

          {/* Generate Token Form */}
          <div className="flex gap-3 mb-6">
            <input
              type="text"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Token name (optional)"
              className="flex-1 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              onClick={generateToken}
              disabled={generating}
              className="px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              {generating ? "Generating..." : "Generate Token"}
            </button>
          </div>

          {/* Token List */}
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-16 bg-[var(--card-bg)] rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : tokens.length === 0 ? (
            <div className="text-center py-8 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-[var(--muted)]">
              No tokens generated yet.
            </div>
          ) : (
            <div className="space-y-3">
              {tokens.map((token) => (
                <div
                  key={token.id}
                  className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-lg p-4 flex items-center justify-between"
                >
                  <div>
                    <p className="font-medium text-sm">{token.name}</p>
                    <p className="font-mono text-xs text-[var(--muted)] mt-1">
                      {token.token.substring(0, 12)}...
                      {token.token.substring(token.token.length - 4)}
                    </p>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      Created {new Date(token.created_at).toLocaleDateString()}
                      {token.last_used_at &&
                        ` | Last used ${new Date(
                          token.last_used_at
                        ).toLocaleDateString()}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => copyToClipboard(token.token)}
                      className="px-3 py-1.5 text-xs bg-[var(--card-border)] rounded-lg hover:bg-[var(--muted)]/30 transition-colors"
                    >
                      {copied === token.token ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={() => deleteToken(token.id)}
                      className="px-3 py-1.5 text-xs bg-[var(--danger)]/10 text-[var(--danger)] rounded-lg hover:bg-[var(--danger)]/20 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sign Out */}
        <section className="border-t border-[var(--card-border)] pt-8">
          <button
            onClick={handleSignOut}
            className="px-4 py-2 bg-[var(--danger)]/10 text-[var(--danger)] rounded-lg text-sm font-medium hover:bg-[var(--danger)]/20 transition-colors"
          >
            Sign Out
          </button>
        </section>
      </main>
    </div>
  );
}
