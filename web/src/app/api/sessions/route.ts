import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { verifyCliToken } from "@/lib/auth";
import { withRateLimit } from "@/lib/rate-limit";
import type { Database } from "@/lib/database.types";

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("user_id");
  const status = request.nextUrl.searchParams.get("status");

  let query = supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false });

  if (userId) query = query.eq("host_user_id", userId);
  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ sessions: data });
}

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = request.headers.get("x-forwarded-for") || "anonymous";
  const rateLimitResponse = withRateLimit(`sessions-post:${ip}`);
  if (rateLimitResponse) return rateLimitResponse;

  const authHeader = request.headers.get("authorization");
  const tokenResult = await verifyCliToken(authHeader);

  if (!tokenResult) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { project_name, tunnel_url } = body;

  if (!project_name) {
    return NextResponse.json(
      { error: "project_name is required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({
      host_user_id: tokenResult.userId,
      project_name,
      tunnel_url: tunnel_url || null,
      status: "active",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ session: data });
}
