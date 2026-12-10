import { addMinutes, format, parseISO } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Africa/Lagos";

/** Weekly slot: day 0=Sunday … 6=Saturday, time as HH:mm in user's IANA timezone. */
export type WeeklySlot = {
  dayOfWeek: number;
  timeLocal: string;
};

/**
 * Build UTC instant for the next occurrence of a weekly local day/time.
 */
export function nextWeeklyOccurrenceUtc(
  slot: WeeklySlot,
  timezone: string,
  from: Date = new Date(),
): Date {
  const zoned = toZonedTime(from, timezone);
  const [h, m] = slot.timeLocal.split(":").map(Number);
  const candidate = new Date(zoned);
  candidate.setHours(h, m ?? 0, 0, 0);
  const dow = candidate.getDay();
  let delta = slot.dayOfWeek - dow;
  if (delta < 0) delta += 7;
  if (delta === 0 && candidate.getTime() <= zoned.getTime()) delta = 7;
  candidate.setDate(candidate.getDate() + delta);
  return fromZonedTime(candidate, timezone);
}

/** Convert a local date + time string to UTC. */
export function localDateTimeToUtc(
  dateStr: string,
  timeLocal: string,
  timezone: string,
): Date {
  const [h, m] = timeLocal.split(":").map(Number);
  const [y, mo, d] = dateStr.split("-").map(Number);
  const local = new Date(y, mo - 1, d, h, m ?? 0, 0, 0);
  return fromZonedTime(local, timezone);
}

export function formatInTimezone(
  isoUtc: string,
  timezone: string,
  pattern = "EEE, MMM d · h:mm a",
): string {
  const zoned = toZonedTime(parseISO(isoUtc), timezone);
  return format(zoned, pattern);
}

/** Display `HH:mm` (24h storage) as 12-hour clock, e.g. `18:00` → `6:00 PM`. */
export function formatTime12h(timeLocal: string): string {
  const [hRaw, mRaw] = timeLocal.split(":");
  const h24 = Number(hRaw);
  const m = Number(mRaw ?? 0);
  if (!Number.isFinite(h24) || !Number.isFinite(m)) return timeLocal;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Reminder windows relative to session start (minutes before). */
export const REMINDER_OFFSETS = {
  gym_in_30: 30,
  time_to_leave: 45,
} as const;

export type ReminderKind =
  | keyof typeof REMINDER_OFFSETS
  | "missed_nudge"
  | "weekly_summary"
  | "daily_checkin"
  | "streak_risk"
  | "streak_kickstart"
  | "meal_breakfast"
  | "meal_lunch"
  | "meal_dinner"
  | "meal_snack"
  | "morning_focus"
  | "midday_log"
  | "evening_grow"
  | "workout_focus"
  | "rest_day_tip"
  | "protein_nudge"
  | "hydration_nudge";

export function reminderFireAt(
  sessionStartUtc: Date,
  kind: keyof typeof REMINDER_OFFSETS,
): Date {
  return addMinutes(sessionStartUtc, -REMINDER_OFFSETS[kind]);
}

export function idempotencyKey(
  userId: string,
  kind: ReminderKind,
  sessionId: string | null,
  windowStartIso: string,
): string {
  return `${userId}:${kind}:${sessionId ?? "none"}:${windowStartIso}`;
}

export function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}