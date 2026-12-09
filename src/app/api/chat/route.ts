import { createClient } from "@/lib/supabase/server";
import { isOllamaConfigured, isSupabaseConfigured } from "@/lib/env";
import { loadBuddySystemPrompt, ollamaChatStream } from "@/lib/ollama";

export async function POST(request: Request) {
  if (!isOllamaConfigured()) {
    return new Response(
      "AI gym buddy is not configured. Add OLLAMA_API_KEY for Ollama Cloud (https://ollama.com) or set OLLAMA_BASE_URL for self-hosted.",
      { status: 503 },
    );
  }

  const { messages, guestContext } = (await request.json()) as {
    messages: { role: string; content: string }[];
    guestContext?: string;
  };

  let context = guestContext ?? "";
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (!supabase) {
      return new Response("Supabase misconfigured", { status: 503 });
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response("Sign in for cloud-synced buddy context, or use guest mode client context.", {
        status: 401,
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    const { data: plan } = await supabase
      .from("user_plans")
      .select("name")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    const { data: equipment } = await supabase
      .from("gym_equipment")
      .select("name, equipment_tags, gyms!inner(user_id)")
      .eq("gyms.user_id", user.id)
      .eq("confirmed", true);

    context = [
      "User profile:",
      JSON.stringify(profile, null, 2),
      "Active plan:",
      JSON.stringify(plan, null, 2),
      "Confirmed equipment:",
      JSON.stringify(equipment, null, 2),
    ].join("\n");
  }

  const system = `${loadBuddySystemPrompt()}\n\n---\nCONTEXT (read-only; confirm before changing schedule):\n${context}`;

  const upstream = await ollamaChatStream([
    { role: "system", content: system },
    ...messages,
  ]);

  if (!upstream.ok || !upstream.body) {
    const err = await upstream.text();
    return new Response(err, { status: upstream.status });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}