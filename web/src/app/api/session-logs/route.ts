import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/lib/database.types";

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id");

  if (!sessionId) {
    return NextResponse.json(
      { error: "session_id is required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("session_logs")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ logs: data });
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  // Support batch inserts
  const logs = Array.isArray(body) ? body : [body];

  const insertData = logs.map((log) => ({
    session_id: log.session_id,
    type: log.type || "info",
    message: log.message,
    metadata: log.metadata || null,
  }));

  // Validate
  for (const log of insertData) {
    if (!log.session_id || !log.message) {
      return NextResponse.json(
        { error: "session_id and message are required for all logs" },
        { status: 400 }
      );
    }
  }

  const { data, error } = await supabase
    .from("session_logs")
    .insert(insertData)
    .select();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ logs: data });
}
