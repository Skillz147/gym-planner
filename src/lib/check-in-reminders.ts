import { addMinutes, isBefore } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import {
  STREAK_KICKSTART_DAYS,
  buildCheckInSnapshot,
  localDateKey,
  type CheckInSnapshot,
} from "@/lib/check-in";
import type { GuestCheckInState } from "@/lib/guest/types";
import {
  idempotencyKey,
  localDateTimeToUtc,
  type ReminderKind,
} from "@/lib/timezone";

export type CheckInDueReminder = {
  kind: ReminderKind;
  fireAt: Date;
  idempotencyKey: string;
  title: string;
  body: string;
  url: string;
};

function localParts(timezone: string, at: Date) {
  const dateKey = localDateKey(timezone, at);
  const zoned = toZonedTime(at, timezone);
  return { dateKey, hour: zoned.getHours(), minute: zoned.getMinutes() };
}

function fireLocal(
  dateKey: string,
  hour: number,
  minute: number,
  timezone: string,
): Date {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return localDateTimeToUtc(dateKey, `${hh}:${mm}`, timezone);
}

function inWindow(fireAt: Date, now: Date, lookAheadMinutes: number): boolean {
  const windowStart = addMinutes(now, -lookAheadMinutes);
  const windowEnd = addMinutes(now, lookAheadMinutes);
  return !isBefore(fireAt, windowStart) && isBefore(fireAt, windowEnd);
}

export function dueCheckInReminders(input: {
  userId: string;
  timezone: string;
  preferredName?: string | null;
  trainerName?: string | null;
  accountability?: string | null;
  checkIn: GuestCheckInState;
  now?: Date;
  lookAheadMinutes?: number;
}): CheckInDueReminder[] {
  const now = input.now ?? new Date();
  const lookAhead = input.lookAheadMinutes ?? 6;
  const snap = buildCheckInSnapshot(input.checkIn, input.timezone, now);
  const { dateKey } = localParts(input.timezone, now);
  const name = input.preferredName?.trim() || "athlete";
  const coach = input.trainerName?.trim() || "Buddy";
  const accountability = input.accountability ?? "sessions";

  // Light touch: only streak-risk when active; skip daily spam
  const allowDaily = accountability !== "light";
  const due: CheckInDueReminder[] = [];

  const push = (
    kind: ReminderKind,
    hour: number,
    minute: number,
    title: string,
    body: string,
    url = "/",
  ) => {
    const fireAt = fireLocal(dateKey, hour, minute, input.timezone);
    if (!inWindow(fireAt, now, lookAhead)) return;
    due.push({
      kind,
      fireAt,
      idempotencyKey: idempotencyKey(
        input.userId,
        kind,
        null,
        fireAt.toISOString(),
      ),
      title,
      body,
      url,
    });
  };

  if (allowDaily) {
    // Morning focus — always (habit loop)
    push(
      "morning_focus",
      7,
      0,
      `${coach}: start strong`,
      `${name}, check today’s schedule and meals. Small wins stack.`,
      "/?tab=schedule",
    );

    // Midday log / stay on plan
    push(
      "midday_log",
      12,
      15,
      `${coach}: midday check`,
      `Hit lunch from your plan, then log any morning work. Consistency beats intensity.`,
      "/?tab=log",
    );
  }

  if (!snap.checkedToday && allowDaily) {
    // Afternoon kickstart / habit nudge
    if (!snap.streakActive && snap.consecutive > 0) {
      push(
        "streak_kickstart",
        16,
        0,
        `${coach}: ${snap.daysToKickstart} more to ignite`,
        `${name}, you're ${snap.consecutive}/${STREAK_KICKSTART_DAYS} toward a live streak. Check in today — miss a day and you restart.`,
      );
    }

    // Evening daily check-in
    push(
      "daily_checkin",
      18,
      0,
      `${coach}: daily check-in`,
      snap.streakActive
        ? `${name}, protect the ${snap.streak}-day streak — check in before the day ends.`
        : `${name}, open Gym Planner and check in. ${STREAK_KICKSTART_DAYS} days in a row starts your streak.`,
    );
  }

  // Streak at risk — late evening if still not checked in
  if (!snap.checkedToday && snap.streakActive) {
    push(
      "streak_risk",
      20,
      30,
      `${coach}: streak at risk`,
      `${name}, miss today and your ${snap.streak}-day streak dies. One tap check-in keeps it alive.`,
    );
  }

  return due;
}

export function checkInMotivationLine(snap: CheckInSnapshot): {
  title: string;
  body: string;
} | null {
  if (snap.checkedToday && snap.streakActive) {
    return {
      title: `${snap.streak}-day streak live`,
      body: "Checked in. Keep the chain — tomorrow needs you too.",
    };
  }
  if (snap.checkedToday && !snap.streakActive) {
    return {
      title: `${snap.consecutive}/${STREAK_KICKSTART_DAYS} toward streak`,
      body: "Nice check-in. Stack consecutive days to ignite the streak.",
    };
  }
  if (snap.streakActive) {
    return {
      title: "Protect the streak",
      body: `Your ${snap.streak}-day streak dies if you miss today. Check in before the day closes.`,
    };
  }
  if (snap.consecutive > 0) {
    return {
      title: "Almost ignited",
      body: `${snap.daysToKickstart} more consecutive day(s) starts your streak. Don't break the build.`,
    };
  }
  return null;
}
