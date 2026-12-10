/**
 * Personal coach notifications — built from the athlete's schedule, program,
 * diet targets, coaching style and reminder preferences. Pure, so the service
 * worker (on-device) and the server cron (Web Push) send the same messages
 * with the same ids/tags (a device shows one copy even if both fire).
 */
import { addDays, addMinutes } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { localDateKey } from "@/lib/check-in";
import { formatTime12h, localDateTimeToUtc } from "@/lib/timezone";

export type ReminderPrefs = {
  /** Morning briefing on training days + "starts in 30" heads-up. */
  workout: boolean;
  /** "Time to leave" based on travel time (gym only). */
  leave: boolean;
  missed: boolean;
  rest_day: boolean;
  /** Meal + protein nudges tied to diet targets. */
  nutrition: boolean;
  hydration: boolean;
  check_in: boolean;
  weekly_review: boolean;
  /** Local HH:mm for the morning briefing. */
  briefing_time: string;
};

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  workout: true,
  leave: true,
  missed: true,
  rest_day: true,
  nutrition: true,
  hydration: true,
  check_in: true,
  weekly_review: true,
  briefing_time: "07:00",
};

export function defaultReminderPrefs(accountability?: string | null): ReminderPrefs {
  if (accountability === "light") {
    return { ...DEFAULT_REMINDER_PREFS, rest_day: false, hydration: false, check_in: false };
  }
  return { ...DEFAULT_REMINDER_PREFS };
}

export function normalizeReminderPrefs(
  prefs: Partial<ReminderPrefs> | null | undefined,
  accountability?: string | null,
): ReminderPrefs {
  const base = defaultReminderPrefs(accountability);
  const merged = { ...base, ...(prefs ?? {}) };
  if (!/^\d{2}:\d{2}$/.test(merged.briefing_time)) merged.briefing_time = base.briefing_time;
  return merged;
}

/** notification_preferences columns controlled by each toggle. */
export const PREF_COLUMNS: Record<keyof Omit<ReminderPrefs, "briefing_time">, string[]> = {
  workout: ["workout_focus", "gym_in_30"],
  leave: ["time_to_leave"],
  missed: ["missed_nudge"],
  rest_day: ["rest_day_tip"],
  nutrition: ["protein_nudge", "meal_breakfast", "meal_lunch", "meal_dinner", "meal_snack", "midday_log"],
  hydration: ["hydration_nudge"],
  check_in: ["daily_checkin", "streak_risk", "streak_kickstart", "morning_focus", "evening_grow"],
  weekly_review: ["weekly_summary"],
};

export function prefsToColumns(prefs: ReminderPrefs): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const [k, cols] of Object.entries(PREF_COLUMNS)) {
    for (const c of cols) out[c] = Boolean(prefs[k as keyof typeof PREF_COLUMNS]);
  }
  return out;
}

export type CoachKind =
  | "workout_focus"
  | "gym_in_30"
  | "time_to_leave"
  | "missed_nudge"
  | "rest_day_tip"
  | "protein_nudge"
  | "hydration_nudge"
  | "weekly_summary";

export type CoachSlot = {
  id: string;
  kind: CoachKind;
  fireAt: string;
  title: string;
  body: string;
  url: string;
  sessionId?: string;
};

export type CoachSession = {
  id: string;
  scheduled_at: string;
  status: string;
  title?: string | null;
  /** e.g. "Goblet Squat 3×8–10 @ 16 kg · Floor Press · Row" */
  summary?: string | null;
  minutes?: number | null;
};

export type WeekStats = {
  done: number;
  planned: number;
  missed: number;
  highlight?: string | null;
};

export type CoachNotifyInput = {
  timezone: string;
  trainerName?: string | null;
  preferredName?: string | null;
  style?: string | null;
  goal?: string | null;
  prefs: ReminderPrefs;
  sessions: CoachSession[];
  /** Local yyyy-MM-dd dates with a logged workout. */
  loggedDates?: string[];
  travelMinutes?: number | null;
  atGym?: boolean;
  nutrition?: { kcal: number; protein_g: number; water_l: number } | null;
  injuries?: string[];
  week?: WeekStats | null;
  now?: Date;
  horizonDays?: number;
};

type Style = "tough" | "balanced" | "supportive";
function pick(style: string | null | undefined, v: Record<Style, string>): string {
  return v[(style as Style) in v ? (style as Style) : "balanced"];
}

const REST_TIPS = [
  "Rest day. A 20–30 min walk helps you recover faster than lying still.",
  "Recovery day: aim for 7–9 hours of sleep tonight — that's when you get stronger.",
  "Rest day. Hit your protein anyway — muscles rebuild on off days too.",
  "Off day: 10 minutes of easy mobility (hips, upper back, ankles) keeps you moving well.",
  "Rest day. Keep steps up and water flowing — tomorrow's session will feel better.",
  "Recovery day: light stretching + a walk beats a full day on the couch.",
];

const INJURY_TIPS: Record<string, string> = {
  knee: "Knee care: 2 sets of slow glute bridges and wall sits (pain-free) keep the joint happy.",
  lower_back: "Back care: try bird dogs and dead bugs today — gentle core work helps your back.",
  shoulder: "Shoulder care: band pull-aparts and wall slides, slow and pain-free.",
  hip: "Hip care: easy hip circles and glute bridges for 5 minutes.",
  wrist: "Wrist care: gentle wrist circles and forearm stretches between tasks.",
  elbow: "Elbow care: light band work and avoid gripping hard today.",
  neck: "Neck care: chin tucks and shoulder rolls — check your phone posture.",
  ankle: "Ankle care: slow calf raises and ankle circles keep things mobile.",
};

function dayOfYear(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.floor((Date.UTC(y!, m! - 1, d!) - Date.UTC(y!, 0, 0)) / 86_400_000);
}

export function buildCoachSlots(input: CoachNotifyInput): CoachSlot[] {
  const now = input.now ?? new Date();
  const tz = input.timezone || "Africa/Lagos";
  const horizon = Math.min(7, Math.max(1, input.horizonDays ?? 2));
  const coach = input.trainerName?.trim() || "Buddy";
  const name = input.preferredName?.trim() || "";
  const hi = name ? `${name}, ` : "";
  const style = input.style ?? "balanced";
  const prefs = input.prefs;
  const logged = new Set(input.loggedDates ?? []);
  const slots: CoachSlot[] = [];

  const push = (slot: Omit<CoachSlot, "fireAt"> & { fireAt: Date }) => {
    if (slot.fireAt.getTime() <= now.getTime() - 60_000) return;
    slots.push({ ...slot, fireAt: slot.fireAt.toISOString() });
  };

  const planned = input.sessions
    .filter((s) => s.status === "planned")
    .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));

  for (let offset = 0; offset < horizon; offset++) {
    const dateKey = localDateKey(tz, addDays(now, offset));
    const todays = planned.filter((s) => localDateKey(tz, new Date(s.scheduled_at)) === dateKey);
    const briefingAt = localDateTimeToUtc(dateKey, prefs.briefing_time, tz);
    const session = todays[0];

    if (session) {
      const start = new Date(session.scheduled_at);
      const title = session.title?.trim() || "Training";
      const timeLabel = formatTime12h(
        `${String(toZonedTime(start, tz).getHours()).padStart(2, "0")}:${String(toZonedTime(start, tz).getMinutes()).padStart(2, "0")}`,
      );
      const mins = session.minutes ? ` (~${session.minutes} min)` : "";
      if (prefs.workout) {
        const brief = briefingAt < addMinutes(start, -90) ? briefingAt : addMinutes(start, -120);
        push({
          id: `coach-workout_focus-${session.id}`,
          kind: "workout_focus",
          fireAt: brief,
          sessionId: session.id,
          title: `${coach}: today is ${title}`,
          body: `${timeLabel}${mins}. ${session.summary ? `${session.summary}. ` : ""}${pick(style, {
            tough: "No excuses today — show up and beat last time.",
            balanced: "Your targets are ready in Log.",
            supportive: "You've got this — targets are ready when you are.",
          })}`,
          url: "/?tab=schedule",
        });
        push({
          id: `coach-gym_in_30-${session.id}`,
          kind: "gym_in_30",
          fireAt: addMinutes(start, -30),
          sessionId: session.id,
          title: `${coach}: ${title} in 30 min`,
          body: session.summary
            ? `First up: ${session.summary.split(" · ")[0]}. Warm up for 5 min before your first set.`
            : "Get ready — warm up for 5 minutes before your first set.",
          url: "/?tab=log",
        });
      }
      const travel = input.travelMinutes ?? 0;
      if (prefs.leave && input.atGym && travel >= 10) {
        push({
          id: `coach-time_to_leave-${session.id}`,
          kind: "time_to_leave",
          fireAt: addMinutes(start, -travel),
          sessionId: session.id,
          title: `${coach}: time to leave`,
          body: `Head out now to start ${title} on time (${travel} min travel).`,
          url: "/?tab=schedule",
        });
      }
      if (prefs.missed && !logged.has(dateKey)) {
        push({
          id: `coach-missed_nudge-${session.id}`,
          kind: "missed_nudge",
          fireAt: addMinutes(start, 90),
          sessionId: session.id,
          title: pick(style, {
            tough: `${coach}: ${title} isn't logged`,
            balanced: `${coach}: did you train?`,
            supportive: `${coach}: checking in`,
          }),
          body: pick(style, {
            tough: `${hi}you skipped ${title}. Even 20 minutes counts — go now or move it, don't drop it.`,
            balanced: `${hi}log ${title} if you trained. Missed it? Do the first two lifts today or move it to tomorrow.`,
            supportive: `${hi}no stress if today got away from you. A short 20-min version still counts — or move it to tomorrow.`,
          }),
          url: "/?tab=log",
        });
      }
    } else if (prefs.rest_day) {
      const tomorrowKey = localDateKey(tz, addDays(now, offset + 1));
      const tomorrow = planned.find((s) => localDateKey(tz, new Date(s.scheduled_at)) === tomorrowKey);
      const injury = (input.injuries ?? []).find((i) => INJURY_TIPS[i]);
      const doy = dayOfYear(dateKey);
      const tip = injury && doy % 2 === 0 ? INJURY_TIPS[injury]! : REST_TIPS[doy % REST_TIPS.length]!;
      push({
        id: `coach-rest_day_tip-${dateKey}`,
        kind: "rest_day_tip",
        fireAt: briefingAt,
        title: `${coach}: recovery day`,
        body: `${tip}${tomorrow?.title ? ` Tomorrow: ${tomorrow.title}.` : ""}`,
        url: "/",
      });
    }

    if (prefs.hydration && input.nutrition?.water_l) {
      push({
        id: `coach-hydration_nudge-${dateKey}`,
        kind: "hydration_nudge",
        fireAt: localDateTimeToUtc(dateKey, "11:00", tz),
        title: `${coach}: water check`,
        body: `Aim for about ${input.nutrition.water_l} L today${session ? " — add ~0.5 L around your session" : ""}. Have a glass now.`,
        url: "/",
      });
    }
    if (prefs.nutrition && input.nutrition?.protein_g) {
      push({
        id: `coach-protein_nudge-${dateKey}`,
        kind: "protein_nudge",
        fireAt: localDateTimeToUtc(dateKey, "15:30", tz),
        title: `${coach}: protein check`,
        body: `Target today: ${input.nutrition.protein_g} g protein, ~${input.nutrition.kcal} kcal. ${
          session ? "Get a solid protein meal within a few hours of training." : "Spread it over 3–4 meals."
        }`,
        url: "/?diet=1",
      });
    }

    // Weekly review — Sunday 18:00 local
    const dow = toZonedTime(localDateTimeToUtc(dateKey, "12:00", tz), tz).getDay();
    if (prefs.weekly_review && dow === 0) {
      const w = input.week;
      const body = w
        ? `${w.done}/${Math.max(w.planned, w.done)} sessions this week${w.missed ? `, ${w.missed} missed` : ""}.${
            w.highlight ? ` ${w.highlight}.` : ""
          } ${pick(style, {
            tough: w.done >= w.planned ? "Good. Next week, raise the bar." : "Not good enough — lock in next week's sessions now.",
            balanced: "Open your review and set up next week.",
            supportive: w.done ? "Proud of the effort — let's keep it rolling." : "New week, fresh start. You've got this.",
          })}`
        : "Open your week in review and see what's next.";
      push({
        id: `coach-weekly_summary-${dateKey}`,
        kind: "weekly_summary",
        fireAt: localDateTimeToUtc(dateKey, "18:00", tz),
        title: `${coach}: your week in review`,
        body,
        url: "/?tab=home&review=1",
      });
    }
  }
  return slots;
}

/** Completed / planned / missed sessions in the current local week (Mon–Sun). */
export function computeWeekStats(input: {
  timezone: string;
  sessions: { scheduled_at: string; status: string }[];
  workouts: { started_at: string; completed_at: string | null }[];
  now?: Date;
  highlight?: string | null;
}): WeekStats {
  const now = input.now ?? new Date();
  const tz = input.timezone;
  const zoned = toZonedTime(now, tz);
  const mondayOffset = (zoned.getDay() + 6) % 7;
  const start = localDateKey(tz, addDays(now, -mondayOffset));
  const end = localDateKey(tz, addDays(now, 6 - mondayOffset));
  const inWeek = (iso: string) => {
    const k = localDateKey(tz, new Date(iso));
    return k >= start && k <= end;
  };
  const done = input.workouts.filter((w) => w.completed_at && inWeek(w.started_at)).length;
  const weekSessions = input.sessions.filter((s) => inWeek(s.scheduled_at));
  const missed = weekSessions.filter(
    (s) => s.status === "missed" || (s.status === "planned" && new Date(s.scheduled_at).getTime() < now.getTime() - 3 * 3600_000),
  ).length;
  return {
    done,
    planned: Math.max(done, weekSessions.filter((s) => s.status !== "skipped").length),
    missed,
    highlight: input.highlight ?? null,
  };
}
