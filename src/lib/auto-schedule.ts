import { addDays, format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import type { EnergyWindow } from "@/lib/buddy-intro";
import type {
  GuestPlan,
  GuestProfile,
  GuestScheduledSession,
} from "@/lib/guest/types";
import { localDateTimeToUtc } from "@/lib/timezone";

/** Bump when schedule shape changes so old slots get replaced. */
export const BUDDY_AUTO_NOTE = "buddy_auto_v3";

const ENERGY_DEFAULT_TIME: Record<EnergyWindow, string> = {
  morning: "06:30",
  afternoon: "14:00",
  evening: "18:00",
  flexible: "07:00",
};

/** Spread training days across the week (0=Sun … 6=Sat). */
export function pickTrainingWeekdays(daysPerWeek: number): number[] {
  const n = Math.min(7, Math.max(1, Math.round(daysPerWeek)));
  const presets: Record<number, number[]> = {
    1: [1],
    2: [1, 4],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 4, 5],
    6: [1, 2, 3, 4, 5, 6],
    7: [0, 1, 2, 3, 4, 5, 6],
  };
  return presets[n] ?? [1, 3, 5];
}

export function preferredTimeList(input: {
  preferredTimes?: string[];
  energyWindow?: EnergyWindow | null;
}): string[] {
  const parsed = (input.preferredTimes ?? [])
    .map((t) => t.trim())
    .filter((t) => /^\d{1,2}:\d{2}$/.test(t))
    .map((t) => {
      const [h, m] = t.split(":");
      return `${String(Number(h)).padStart(2, "0")}:${m}`;
    });
  if (parsed.length) return [...new Set(parsed)];
  const energy = input.energyWindow ?? "flexible";
  return [ENERGY_DEFAULT_TIME[energy] ?? "07:00"];
}

export function resolveSessionTimeLocal(input: {
  preferredTimes?: string[];
  energyWindow?: EnergyWindow | null;
}): string {
  return preferredTimeList(input)[0]!;
}

function localDateKeyInTz(timezone: string, at: Date): string {
  const zoned = toZonedTime(at, timezone);
  return format(zoned, "yyyy-MM-dd");
}

function localDowInTz(timezone: string, at: Date): number {
  return toZonedTime(at, timezone).getDay();
}

export type AutoScheduleInput = {
  plan: GuestPlan;
  profile: Pick<
    GuestProfile,
    "timezone" | "days_per_week" | "session_length_minutes" | "preferred_training_times"
  >;
  energyWindow?: EnergyWindow | null;
  /** Explicit training weekdays (0=Sun … 6=Sat) chosen by the athlete. */
  weekdays?: number[];
  /** How many days ahead to materialize (default 14). */
  horizonDays?: number;
  from?: Date;
};

/**
 * Build Buddy's rolling weekly schedule from plan + prefs.
 * Does not require chat — deterministic trainer booking.
 */
export function buildBuddyAutoSessions(
  input: AutoScheduleInput,
): Omit<GuestScheduledSession, "id">[] {
  const daysPerWeek = input.profile.days_per_week ?? input.plan.days.length ?? 3;
  const weekdays = input.weekdays?.length
    ? [...new Set(input.weekdays)].filter((d) => d >= 0 && d <= 6)
    : pickTrainingWeekdays(daysPerWeek);
  const times = preferredTimeList({
    preferredTimes: input.profile.preferred_training_times,
    energyWindow: input.energyWindow,
  });
  const duration = input.profile.session_length_minutes ?? 45;
  const horizon = input.horizonDays ?? 14;
  const from = input.from ?? new Date();
  const planDays = [...input.plan.days].sort((a, b) => a.sort_order - b.sort_order);
  if (!planDays.length) return [];

  const sessions: Omit<GuestScheduledSession, "id">[] = [];
  let planCursor = 0;

  for (let i = 0; i < horizon; i++) {
    const day = addDays(from, i);
    const dow = localDowInTz(input.profile.timezone, day);
    if (!weekdays.includes(dow)) continue;

    const dateKey = localDateKeyInTz(input.profile.timezone, day);
    // One consistent training time (the athlete's first preferred slot).
    const timeLocal = times[0]!;
    const startUtc = localDateTimeToUtc(dateKey, timeLocal, input.profile.timezone);
    if (startUtc.getTime() <= from.getTime()) continue;

    const planDay = planDays[planCursor % planDays.length]!;
    planCursor += 1;

    sessions.push({
      user_plan_day_id: planDay.id,
      scheduled_at: startUtc.toISOString(),
      duration_minutes: duration,
      status: "planned",
      is_rest_day: false,
      is_one_off: false,
      recurrence: { dayOfWeek: dow, timeLocal },
      notes: BUDDY_AUTO_NOTE,
    });
  }

  return sessions;
}

export function isBuddyAutoSession(
  session: Pick<GuestScheduledSession, "notes" | "is_one_off" | "recurrence">,
): boolean {
  if (session.notes?.startsWith("buddy_auto")) return true;
  return session.is_one_off === false && Boolean(session.recurrence);
}

/** True when upcoming auto slots are on an older generator version. */
export function needsScheduleRefresh(
  sessions: GuestScheduledSession[],
): boolean {
  const now = Date.now();
  const upcoming = sessions.filter(
    (s) => s.status === "planned" && new Date(s.scheduled_at).getTime() > now,
  );
  if (upcoming.length < 3) return true;
  return upcoming.some(
    (s) => isBuddyAutoSession(s) && !s.notes?.startsWith(BUDDY_AUTO_NOTE),
  );
}

export function describeAutoSchedule(input: {
  daysPerWeek: number;
  timeLocal: string;
  weekdays: number[];
  planName?: string;
}): string {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = input.weekdays.map((d) => names[d]).join(" · ");
  return `${input.daysPerWeek}×/week · ${days} · ${input.timeLocal}${
    input.planName ? ` · ${input.planName}` : ""
  }`;
}
