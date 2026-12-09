import { format, parseISO, subDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import type {
  CheckInRewardId,
  GuestCheckIn,
  GuestCheckInState,
  GuestTrophy,
} from "@/lib/guest/types";

/** Consecutive days required before a streak is considered active. */
export const STREAK_KICKSTART_DAYS = 3;

export function defaultCheckInState(weeklyGoal = 7): GuestCheckInState {
  return {
    entries: [],
    weeklyGoal: Math.min(7, Math.max(1, weeklyGoal)),
    streakGoal: 14,
    points: 0,
    trophies: [],
    unlockedRewardIds: [],
    claimedRewardIds: [],
  };
}

/** Local calendar date YYYY-MM-DD in the user's timezone. */
export function localDateKey(timezone: string, at: Date = new Date()): string {
  const zoned = toZonedTime(at, timezone);
  return format(zoned, "yyyy-MM-dd");
}

export function shiftLocalDateKey(dateKey: string, days: number): string {
  const base = parseISO(`${dateKey}T12:00:00`);
  return format(subDays(base, -days), "yyyy-MM-dd");
}

export function checkedDateSet(entries: GuestCheckIn[]): Set<string> {
  return new Set(entries.map((e) => e.dateLocal));
}

export function hasCheckedInOn(entries: GuestCheckIn[], dateLocal: string): boolean {
  return entries.some((e) => e.dateLocal === dateLocal);
}

/**
 * Raw consecutive check-in days ending at today (or yesterday if today not checked).
 * Miss one calendar day → chain breaks (streak dies after that 24h window).
 */
export function consecutiveDays(
  entries: GuestCheckIn[],
  todayKey: string,
): number {
  const set = checkedDateSet(entries);
  let cursor = todayKey;
  if (!set.has(cursor)) {
    cursor = shiftLocalDateKey(todayKey, -1);
    if (!set.has(cursor)) return 0;
  }
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftLocalDateKey(cursor, -1);
  }
  return streak;
}

/** Active streak only after kickstart (3 consecutive days). Otherwise 0. */
export function activeStreak(entries: GuestCheckIn[], todayKey: string): number {
  const n = consecutiveDays(entries, todayKey);
  return n >= STREAK_KICKSTART_DAYS ? n : 0;
}

export function isStreakActive(entries: GuestCheckIn[], todayKey: string): boolean {
  return consecutiveDays(entries, todayKey) >= STREAK_KICKSTART_DAYS;
}

/** Best consecutive run that reached kickstart (0 if never ignited). */
export function longestActiveStreak(entries: GuestCheckIn[]): number {
  const dates = [...checkedDateSet(entries)].sort();
  if (!dates.length) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    if (shiftLocalDateKey(dates[i - 1]!, 1) === dates[i]!) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 1;
    }
  }
  return best >= STREAK_KICKSTART_DAYS ? best : 0;
}

export type WeekDayStatus = "checked" | "missed" | "today" | "future";

export type WeekDayReadout = {
  dateLocal: string;
  label: string;
  status: WeekDayStatus;
};

/** Last 7 days ending today (oldest → newest). */
export function weekReadout(
  entries: GuestCheckIn[],
  todayKey: string,
): WeekDayReadout[] {
  const set = checkedDateSet(entries);
  const days: WeekDayReadout[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateLocal = shiftLocalDateKey(todayKey, -i);
    const label = format(parseISO(`${dateLocal}T12:00:00`), "EEE").slice(0, 2);
    let status: WeekDayStatus;
    if (dateLocal === todayKey) {
      status = set.has(dateLocal) ? "checked" : "today";
    } else if (set.has(dateLocal)) {
      status = "checked";
    } else {
      status = "missed";
    }
    days.push({ dateLocal, label, status });
  }
  return days;
}

export function weekProgress(
  entries: GuestCheckIn[],
  todayKey: string,
): number {
  return weekReadout(entries, todayKey).filter((d) => d.status === "checked").length;
}

export type CheckInSnapshot = {
  todayKey: string;
  checkedToday: boolean;
  /** Raw consecutive days (building or active). */
  consecutive: number;
  /** Active streak value (0 until kickstart). */
  streak: number;
  streakActive: boolean;
  /** Days still needed to ignite streak (0 when active). */
  daysToKickstart: number;
  bestStreak: number;
  weekDays: WeekDayReadout[];
  weekDone: number;
  weeklyGoal: number;
  streakGoal: number;
  missedLast7: number;
  /** Prestige — sum of hard trophies only. */
  points: number;
  trophies: GuestTrophy[];
  trophyCount: number;
};

export function buildCheckInSnapshot(
  state: GuestCheckInState,
  timezone: string,
  at: Date = new Date(),
): CheckInSnapshot {
  const todayKey = localDateKey(timezone, at);
  const weekDays = weekReadout(state.entries, todayKey);
  const weekDone = weekDays.filter((d) => d.status === "checked").length;
  const consecutive = consecutiveDays(state.entries, todayKey);
  const streakActive = consecutive >= STREAK_KICKSTART_DAYS;
  const streak = streakActive ? consecutive : 0;
  const trophies = state.trophies ?? [];

  return {
    todayKey,
    checkedToday: hasCheckedInOn(state.entries, todayKey),
    consecutive,
    streak,
    streakActive,
    daysToKickstart: streakActive
      ? 0
      : Math.max(0, STREAK_KICKSTART_DAYS - consecutive),
    bestStreak: longestActiveStreak(state.entries),
    weekDays,
    weekDone,
    weeklyGoal: state.weeklyGoal,
    streakGoal: state.streakGoal,
    missedLast7: weekDays.filter((d) => d.status === "missed").length,
    points: state.points,
    trophies,
    trophyCount: trophies.length,
  };
}

/** How many consecutive missed days before today (excluding today). */
export function priorMissStreak(
  entries: GuestCheckIn[],
  todayKey: string,
): number {
  const set = checkedDateSet(entries);
  let cursor = shiftLocalDateKey(todayKey, -1);
  let misses = 0;
  for (let i = 0; i < 60; i++) {
    if (set.has(cursor)) break;
    misses += 1;
    cursor = shiftLocalDateKey(cursor, -1);
  }
  return misses;
}

export function streakStatusLabel(snap: CheckInSnapshot): string {
  if (snap.streakActive) {
    return `${snap.streak}-day streak`;
  }
  if (snap.consecutive === 0) {
    return `Check in ${STREAK_KICKSTART_DAYS} days to start a streak`;
  }
  return `${snap.consecutive}/${STREAK_KICKSTART_DAYS} toward streak`;
}

/** @deprecated cheap reward detection removed — use detectNewTrophies */
export function detectNewRewards(
  _state: GuestCheckInState,
  _todayKey: string,
  _previousMissStreak: number,
): CheckInRewardId[] {
  return [];
}
