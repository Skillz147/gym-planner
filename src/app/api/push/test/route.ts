import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendWebPush } from "@/lib/push";
import { isPushConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST() {
  if (!isPushConfigured()) {
    return NextResponse.json({ error: "Notifications are unavailable right now." }, { status: 503 });
  }
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Notifications are unavailable right now." }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const { data: sub } = await admin
    .from("push_subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!sub) {
    return NextResponse.json({ error: "No subscription on this device" }, { status: 400 });
  }

  try {
    await sendWebPush(sub, {
      title: "Gym Planner test",
      body: "Notifications are working — see you at the gym.",
      url: "/settings",
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[push/test] send error", e);
    return NextResponse.json(
      { error: "Couldn't send a test notification right now." },
      { status: 500 },
    );
  }
}