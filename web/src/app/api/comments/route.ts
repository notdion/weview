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
  const sessionId = request.nextUrl.searchParams.get("session_id");

  if (!sessionId) {
    return NextResponse.json(
      { error: "session_id is required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("comments")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comments: data });
}

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = request.headers.get("x-forwarded-for") || "anonymous";
  const rateLimitResponse = withRateLimit(`comments-post:${ip}`);
  if (rateLimitResponse) return rateLimitResponse;

  const body = await request.json();
  const { session_id, x, y, text, path, screenshot_url } = body;

  if (!session_id || x === undefined || y === undefined || !text) {
    return NextResponse.json(
      { error: "session_id, x, y, and text are required" },
      { status: 400 }
    );
  }

  // Try to get user from CLI token or session
  let userId: string | null = null;
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const tokenResult = await verifyCliToken(authHeader);
    if (tokenResult) {
      userId = tokenResult.userId;
    }
  }

  // Upload screenshot if provided as base64
  let screenshotUrl = screenshot_url || null;
  if (body.screenshot_base64) {
    try {
      const buffer = Buffer.from(body.screenshot_base64, "base64");
      const fileName = `${session_id}/${Date.now()}.png`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("comment-screenshots")
        .upload(fileName, buffer, {
          contentType: "image/png",
          upsert: false,
        });

      if (!uploadError && uploadData) {
        const {
          data: { publicUrl },
        } = supabase.storage
          .from("comment-screenshots")
          .getPublicUrl(uploadData.path);

        screenshotUrl = publicUrl;
      }
    } catch {
      // Continue without screenshot if upload fails
    }
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({
      session_id,
      user_id: userId,
      x: Math.round(x),
      y: Math.round(y),
      text,
      path: path || "/",
      screenshot_url: screenshotUrl,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comment: data });
}
