import { addMinutes, isAfter, isBefore } from "date-fns";
import {
  idempotencyKey,
  reminderFireAt,
  type ReminderKind,
} from "./timezone";

export type DueReminder = {
  kind: ReminderKind;
  fireAt: Date;
  idempotencyKey: string;
  title: string;
  body: string;
};

type SessionLike = {
  id: string;
  user_id: string;
  scheduled_at: string;
  status: string;
  travel_minutes?: number | null;
};

const MISSED_GRACE_MINUTES = 90;

/** Compute reminders due in [now - lookAhead, now + lookAhead) for cron tick tolerance. */
export function dueRemindersForSession(
  session: SessionLike,
  now: Date,
  lookAheadMinutes = 6,
  trainerName = "Buddy",
): DueReminder[] {
  if (session.status !== "planned") return [];

  const start = new Date(session.scheduled_at);
  const windowStart = addMinutes(now, -lookAheadMinutes);
  const windowEnd = addMinutes(now, lookAheadMinutes);
  const travel = session.travel_minutes ?? 20;
  const coach = trainerName.trim() || "Buddy";
  const due: DueReminder[] = [];

  const pushIfDue = (
    kind: ReminderKind,
    fireAt: Date,
    title: string,
    body: string,
  ) => {
    if (isBefore(fireAt, windowStart) || !isBefore(fireAt, windowEnd)) return;
    due.push({
      kind,
      fireAt,
      idempotencyKey: idempotencyKey(
        session.user_id,
        kind,
        session.id,
        fireAt.toISOString(),
      ),
      title,
      body,
    });
  };

  pushIfDue(
    "gym_in_30",
    reminderFireAt(start, "gym_in_30"),
    `${coach}: gym in 30`,
    "Start getting ready — your workout is coming up.",
  );

  const leaveAt = addMinutes(start, -travel);
  pushIfDue(
    "time_to_leave",
    leaveAt,
    `${coach}: time to leave`,
    `Head out now to arrive on time (${travel} min travel).`,
  );

  const missedAt = addMinutes(start, MISSED_GRACE_MINUTES);
  if (isAfter(now, missedAt) && isBefore(missedAt, windowEnd)) {
    pushIfDue(
      "missed_nudge",
      missedAt,
      `${coach}: missed session?`,
      "No worries — reschedule or do a quick home backup session.",
    );
  }

  return due;
}

export function weeklySummaryWindow(
  now: Date,
  timezone: string,
): { fireAt: Date; weekKey: string } | null {
  // Sunday 18:00 local — approximated via UTC string key from caller
  void timezone;
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  if (day !== 0 || hour < 17 || hour >= 18) return null;
  const weekKey = now.toISOString().slice(0, 10);
  return { fireAt: now, weekKey };
}

export function weeklySummaryIdempotency(userId: string, weekKey: string): string {
  return idempotencyKey(userId, "weekly_summary", null, weekKey);
}