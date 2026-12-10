import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRelativePath } from "@/lib/safe-redirect";

function publicOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : url.origin;
}

function withParam(next: string, key: string): string {
  return `${next}${next.includes("?") ? "&" : "?"}${key}=1`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRelativePath(searchParams.get("next"), "/");
  const base = publicOrigin(request);

  if (code && !searchParams.get("error")) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(withParam(next, "synced"), base));
      }
    }
  }

  return NextResponse.redirect(new URL("/?auth_error=1", base));
}
