import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendWebPush } from "@/lib/push";
import { isPushConfigured } from "@/lib/env.server";

export async function POST() {
  if (!isPushConfigured()) {
    return NextResponse.json(
      { error: "Notifications are unavailable right now." },
      { status: 503 },
    );
  }
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Notifications are unavailable right now." },
      { status: 503 },
    );
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: sub } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (!sub) {
    return NextResponse.json(
      { error: "No subscription on this device" },
      { status: 400 },
    );
  }

  try {
    await sendWebPush(sub, {
      title: "Gym Planner test",
      body: "Notifications are working — see you at the gym.",
      url: "/?tab=settings",
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[push/test] send error", e);
    const message = e instanceof Error ? e.message : "";
    // Gone / expired subscription — tell the client to re-subscribe
    if (
      message.includes("410") ||
      message.includes("404") ||
      message.toLowerCase().includes("gone")
    ) {
      await supabase.from("push_subscriptions").delete().eq("id", sub.id);
      return NextResponse.json(
        {
          error:
            "This device’s push subscription expired. Enable notifications again, then retry.",
          code: "subscription_expired",
        },
        { status: 410 },
      );
    }
    return NextResponse.json(
      {
        error:
          "Couldn't send a test notification. Check VAPID keys match the ones used when this device subscribed.",
        code: "send_failed",
      },
      { status: 500 },
    );
  }
}
