import { addMinutes, isBefore } from "date-fns";
import { checkInStateFromDb } from "@/lib/buddy-check-in-context";
import { dueCheckInReminders } from "@/lib/check-in-reminders";
import { countryFoodHint } from "@/lib/countries";
import { buildGenericMealReminderSlots } from "@/lib/diet-reminders";
import { createAdminClient } from "@/lib/supabase/admin";
import { dueRemindersForSession, weeklySummaryIdempotency } from "@/lib/reminders";
import { sendWebPush, type PushPayload } from "@/lib/push";
import { isPushConfigured } from "@/lib/env.server";
import { idempotencyKey } from "@/lib/timezone";
import { buildCoachSlots, type CoachSession } from "@/lib/coach-notifications";
import type { RemoteCoachState } from "@/lib/coach-state";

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

  const { data: sessions } = await admin
    .from("scheduled_sessions")
    .select("id, user_id, scheduled_at, status")
    .gte("scheduled_at", from.toISOString())
    .lte("scheduled_at", addMinutes(now, 24 * 60).toISOString());

  const result: DispatchResult = { sent: 0, skipped: 0, failed: 0 };

  const { data: baseProfiles } = await admin
    .from("profiles")
    .select("id, travel_minutes, timezone, display_name, buddy_profile, country_code");
  // coach_state is optional (newer schema) — read it separately so older
  // databases keep working on the legacy path.
  const { data: coachRows, error: coachErr } = await admin
    .from("profiles")
    .select("id, coach_state");
  const coachByUser = new Map<string, RemoteCoachState>();
  if (!coachErr) {
    for (const row of coachRows ?? []) {
      const state = row.coach_state as RemoteCoachState | null;
      if (state && state.v === 1 && state.prefs) coachByUser.set(row.id as string, state);
    }
  }
  const profiles = baseProfiles ?? [];

  // Personal coach reminders (workout focus, missed, rest-day, nutrition,
  // hydration, weekly review) for athletes whose device mirrored coach_state.
  await dispatchCoachSlots(admin, profiles, coachByUser, now, lookAhead, result);

  for (const session of sessions ?? []) {
    if (coachByUser.has(session.user_id)) continue; // handled by coach slots
    const profile = profiles?.find((p) => p.id === session.user_id);
    const buddy = (profile?.buddy_profile ?? {}) as { trainer_name?: string };
    const trainerName = buddy.trainer_name?.trim() || "Buddy";
    const due = dueRemindersForSession(
      { ...session, travel_minutes: profile?.travel_minutes },
      now,
      lookAhead,
      trainerName,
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

  // Daily check-in / streak / morning-midday growth nudges
  await dispatchCheckInNudges(admin, profiles ?? [], now, lookAhead, result);

  // Meal-time pushes (generic local-food copy until diet syncs to server)
  await dispatchMealNudges(admin, profiles ?? [], now, lookAhead, result);

  // Weekly summaries (legacy — coach users get a personal review instead)
  if (now.getUTCDay() === 0 && now.getUTCHours() === 17) {
    for (const p of profiles ?? []) {
      if (coachByUser.has(p.id)) continue;
      const key = weeklySummaryIdempotency(p.id, now.toISOString().slice(0, 10));
      const outcome = await sendToUserSubscriptions(
        admin,
        p.id,
        { idempotencyKey: key, kind: "weekly_summary" },
        {
          title: `${((p.buddy_profile ?? {}) as { trainer_name?: string }).trainer_name?.trim() || "Buddy"}: week in review`,
          body: "Open Gym Planner to see sessions completed and what's next.",
          url: "/?tab=home&review=1",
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

async function dispatchCoachSlots(
  admin: ReturnType<typeof createAdminClient>,
  profiles: {
    id: string;
    timezone?: string | null;
    travel_minutes?: number | null;
    display_name?: string | null;
  }[],
  coachByUser: Map<string, RemoteCoachState>,
  now: Date,
  lookAhead: number,
  result: DispatchResult,
) {
  if (!coachByUser.size) return;
  const userIds = [...coachByUser.keys()];
  const horizonFrom = addMinutes(now, -36 * 60).toISOString();
  const horizonTo = addMinutes(now, 48 * 60).toISOString();
  let sessionRows: Record<string, unknown>[] | null = null;
  const withMeta = await admin
    .from("scheduled_sessions")
    .select("id, user_id, scheduled_at, status, duration_minutes, is_rest_day, title, summary")
    .in("user_id", userIds)
    .gte("scheduled_at", horizonFrom)
    .lte("scheduled_at", horizonTo);
  if (withMeta.error) {
    const plain = await admin
      .from("scheduled_sessions")
      .select("id, user_id, scheduled_at, status, duration_minutes, is_rest_day")
      .in("user_id", userIds)
      .gte("scheduled_at", horizonFrom)
      .lte("scheduled_at", horizonTo);
    sessionRows = plain.data as Record<string, unknown>[] | null;
  } else {
    sessionRows = withMeta.data as Record<string, unknown>[] | null;
  }

  const windowStart = addMinutes(now, -lookAhead);
  const windowEnd = addMinutes(now, lookAhead);

  for (const [userId, state] of coachByUser) {
    const profile = profiles.find((p) => p.id === userId);
    const sessions: CoachSession[] = (sessionRows ?? [])
      .filter((r) => r.user_id === userId && !r.is_rest_day)
      .map((r) => ({
        id: r.id as string,
        scheduled_at: r.scheduled_at as string,
        status: r.status as string,
        title: (r.title as string | null) ?? null,
        summary: (r.summary as string | null) ?? null,
        minutes: (r.duration_minutes as number | null) ?? null,
      }));
    const slots = buildCoachSlots({
      timezone: profile?.timezone || "Africa/Lagos",
      trainerName: state.trainer_name,
      preferredName: state.preferred_name || profile?.display_name,
      style: state.style,
      goal: state.goal,
      prefs: state.prefs,
      sessions,
      loggedDates: state.logged_dates,
      travelMinutes: profile?.travel_minutes ?? 20,
      atGym: state.at_gym,
      nutrition: state.nutrition,
      injuries: state.injuries,
      week: state.week,
      now: windowStart,
      horizonDays: 2,
    });
    for (const slot of slots) {
      const fireAt = new Date(slot.fireAt);
      if (isBefore(fireAt, windowStart) || !isBefore(fireAt, windowEnd)) continue;
      // A session already logged / skipped → no workout or missed pushes.
      if (slot.sessionId) {
        const row = sessions.find((s) => s.id === slot.sessionId);
        if (row && row.status !== "planned") continue;
      }
      const key = `coach:${userId}:${slot.id}`;
      const outcome = await sendToUserSubscriptions(
        admin,
        userId,
        { idempotencyKey: key, kind: slot.kind },
        { title: slot.title, body: slot.body, url: slot.url, tag: slot.id },
        slot.kind,
      );
      result.sent += outcome.sent;
      result.skipped += outcome.skipped;
      result.failed += outcome.failed;
    }
  }
}

async function dispatchMealNudges(
  admin: ReturnType<typeof createAdminClient>,
  profiles: {
    id: string;
    timezone?: string | null;
    display_name?: string | null;
    buddy_profile?: Record<string, unknown> | null;
    country_code?: string | null;
  }[],
  now: Date,
  lookAhead: number,
  result: DispatchResult,
) {
  const windowStart = addMinutes(now, -lookAhead);
  const windowEnd = addMinutes(now, lookAhead);

  for (const profile of profiles) {
    const buddy = (profile.buddy_profile ?? {}) as { trainer_name?: string };
    const slots = buildGenericMealReminderSlots({
      timezone: profile.timezone || "Africa/Lagos",
      trainerName: buddy.trainer_name?.trim() || "Buddy",
      foodHint: countryFoodHint(profile.country_code),
      horizonDays: 1,
      now,
    });

    for (const slot of slots) {
      const fireAt = new Date(slot.fireAt);
      if (isBefore(fireAt, windowStart) || !isBefore(fireAt, windowEnd)) continue;
      const key = idempotencyKey(
        profile.id,
        slot.kind,
        null,
        fireAt.toISOString(),
      );
      const outcome = await sendToUserSubscriptions(
        admin,
        profile.id,
        { idempotencyKey: key, kind: slot.kind },
        {
          title: slot.title,
          body: slot.body,
          url: slot.url,
          tag: key,
        },
        slot.kind,
      );
      result.sent += outcome.sent;
      result.skipped += outcome.skipped;
      result.failed += outcome.failed;
    }
  }
}

async function dispatchCheckInNudges(
  admin: ReturnType<typeof createAdminClient>,
  profiles: {
    id: string;
    timezone?: string | null;
    display_name?: string | null;
    buddy_profile?: Record<string, unknown> | null;
  }[],
  now: Date,
  lookAhead: number,
  result: DispatchResult,
) {
  if (!profiles.length) return;

  const userIds = profiles.map((p) => p.id);
  const [{ data: progressRows }, { data: entryRows }] = await Promise.all([
    admin.from("check_in_progress").select("*").in("user_id", userIds),
    admin
      .from("daily_check_ins")
      .select("id, user_id, date_local, checked_at, note")
      .in("user_id", userIds)
      .order("date_local", { ascending: false })
      .limit(5000),
  ]);

  const progressByUser = new Map((progressRows ?? []).map((r) => [r.user_id as string, r]));
  const entriesByUser = new Map<string, typeof entryRows>();
  for (const row of entryRows ?? []) {
    const uid = row.user_id as string;
    const list = entriesByUser.get(uid) ?? [];
    if (list.length < 40) list.push(row);
    entriesByUser.set(uid, list);
  }

  for (const profile of profiles) {
    const progress = progressByUser.get(profile.id);
    const entries = entriesByUser.get(profile.id) ?? [];
    const checkIn = checkInStateFromDb({
      entries: entries.map((e) => ({
        id: e.id as string,
        date_local: e.date_local as string,
        checked_at: e.checked_at as string,
        note: (e.note as string | null) ?? null,
      })),
      weekly_goal: progress?.weekly_goal,
      streak_goal: progress?.streak_goal,
      points: progress?.points,
      unlocked_reward_ids: progress?.unlocked_reward_ids,
      claimed_reward_ids: progress?.claimed_reward_ids,
    });

    const buddy = (profile.buddy_profile ?? {}) as {
      preferred_name?: string;
      trainer_name?: string;
      accountability?: string;
    };

    const due = dueCheckInReminders({
      userId: profile.id,
      timezone: profile.timezone || "Africa/Lagos",
      preferredName: buddy.preferred_name || profile.display_name,
      trainerName: buddy.trainer_name?.trim() || "Buddy",
      accountability: buddy.accountability,
      checkIn,
      now,
      lookAheadMinutes: lookAhead,
    });

    for (const reminder of due) {
      const outcome = await sendToUserSubscriptions(
        admin,
        profile.id,
        reminder,
        {
          title: reminder.title,
          body: reminder.body,
          url: reminder.url,
          tag: reminder.idempotencyKey,
        },
        reminder.kind,
      );
      result.sent += outcome.sent;
      result.skipped += outcome.skipped;
      result.failed += outcome.failed;
    }
  }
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