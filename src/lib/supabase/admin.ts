import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env.public";
import { getServerEnv } from "@/lib/env.server";

export function createAdminClient() {
  const pub = getPublicEnv();
  const srv = getServerEnv();
  if (!pub.NEXT_PUBLIC_SUPABASE_URL || !srv.SUPABASE_SECRET_KEY) {
    throw new Error("Supabase admin client not configured");
  }
  return createClient(pub.NEXT_PUBLIC_SUPABASE_URL, srv.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}