import { addMinutes } from "date-fns";
import { createAdminClient } from "@/lib/supabase/admin";
import { dueRemindersForSession, weeklySummaryIdempotency } from "@/lib/reminders";
import { sendWebPush, type PushPayload } from "@/lib/push";
import { isPushConfigured } from "@/lib/env";

export type DispatchResult = {
  sent: number;
  skipped: number;
  failed: number;
};

export async function dispatchDueReminders(now = new Date()): Promise<DispatchResult> {
  if (!isPushConfigured()) {
    return { sent: 0, skipped: 0, failed: 0 };
  }

  const admin = createAdminClient();
  const lookAhead = 6;
  const from = addMinutes(now, -2);
  const to = addMinutes(now, lookAhead);

  const { data: sessions } = await admin
    .from("scheduled_sessions")
    .select("id, user_id, scheduled_at, status")
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", addMinutes(now, 24 * 60).toISOString());

  const result: DispatchResult = { sent: 0, skipped: 0, failed: 0 };

  const { data: profiles } = await admin.from("profiles").select("id, travel_minutes");

  for (const session of sessions ?? []) {
    const profile = profiles?.find((p) => p.id === session.user_id);
    const due = dueRemindersForSession(
      { ...session, travel_minutes: profile?.travel_minutes },
      now,
      lookAhead,
    );
    for (const reminder of due) {
      const outcome = await sendToUserSubscriptions(admin, session.user_id, reminder, {
        title: reminder.title,
        body: reminder.body,
        url: "/schedule",
        tag: reminder.idempotencyKey,
      });
      result.sent += outcome.sent;
      result.skipped += outcome.skipped;
      result.failed += outcome.failed;
    }
  }

  // Weekly summaries (simple UTC window; production can refine per-timezone batch)
  if (now.getUTCDay() === 0 && now.getUTCHours() === 17) {
    for (const p of profiles ?? []) {
      const key = weeklySummaryIdempotency(p.id, now.toISOString().slice(0, 10));
      const outcome = await sendToUserSubscriptions(
        admin,
        p.id,
        { idempotencyKey: key, kind: "weekly_summary" },
        {
          title: "Your week in review",
          body: "Open Gym Planner to see sessions completed and what's next.",
          url: "/dashboard",
          tag: key,
        },
        "weekly_summary",
      );
      result.sent += outcome.sent;
      result.skipped += outcome.skipped;
      result.failed += outcome.failed;
    }
  }

  return result;
}

async function sendToUserSubscriptions(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  meta: { idempotencyKey: string; kind: string },
  payload: PushPayload,
  kindOverride?: string,
): Promise<DispatchResult> {
  const kind = kindOverride ?? meta.kind;
  const { data: existing } = await admin
    .from("notification_deliveries")
    .select("id")
    .eq("idempotency_key", meta.idempotencyKey)
    .maybeSingle();
  if (existing) return { sent: 0, skipped: 1, failed: 0 };

  const { data: prefs } = await admin
    .from("notification_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  const prefKey = kind as keyof typeof prefs;
  if (prefs && prefKey in prefs && prefs[prefKey] === false) {
    await admin.from("notification_deliveries").insert({
      user_id: userId,
      kind,
      idempotency_key: meta.idempotencyKey,
      title: payload.title,
      body: payload.body,
      status: "skipped",
    });
    return { sent: 0, skipped: 1, failed: 0 };
  }

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("*")
    .eq("user_id", userId);

  if (!subs?.length) {
    await admin.from("notification_deliveries").insert({
      user_id: userId,
      kind,
      idempotency_key: meta.idempotencyKey,
      title: payload.title,
      body: payload.body,
      status: "skipped",
      error: "no_subscriptions",
    });
    return { sent: 0, skipped: 1, failed: 0 };
  }

  let sent = 0;
  let failed = 0;
  for (const sub of subs) {
    try {
      await sendWebPush(sub, payload);
      await admin.from("notification_deliveries").insert({
        user_id: userId,
        subscription_id: sub.id,
        kind,
        idempotency_key: meta.idempotencyKey,
        title: payload.title,
        body: payload.body,
        payload,
        status: "sent",
      });
      sent++;
      break; // one device per idempotency key
    } catch (e) {
      failed++;
      await admin.from("notification_deliveries").insert({
        user_id: userId,
        subscription_id: sub.id,
        kind,
        idempotency_key: meta.idempotencyKey + ":fail:" + sub.id,
        title: payload.title,
        body: payload.body,
        status: "failed",
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return { sent, skipped: 0, failed };
}