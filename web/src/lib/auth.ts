import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * Verify a CLI token and return the associated user_id.
 * Also updates the last_used_at timestamp.
 */
export async function verifyCliToken(
  authHeader: string | null
): Promise<{ userId: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.replace("Bearer ", "");

  // Use a service-level client for token lookup
  const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);

  const { data, error } = await supabase
    .from("cli_tokens")
    .select("user_id")
    .eq("token", token)
    .single();

  if (error || !data) {
    return null;
  }

  // Update last_used_at
  await supabase
    .from("cli_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("token", token);

  return { userId: data.user_id };
}
