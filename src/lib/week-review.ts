import {
  buildCheckInSnapshot,
  localDateKey,
  shiftLocalDateKey,
} from "@/lib/check-in";
import { resolveTrainerName } from "@/lib/buddy-intro";
import { buildTrainingJourney } from "@/lib/training-journey";
import type { GuestStore } from "@/lib/guest/types";

export type WeekReview = {
  weekStartKey: string;
  weekEndKey: string;
  trainerName: string;
  headline: string;
  summary: string;
  tip: string;
  stats: {
    workoutsLogged: number;
    sessionsCompleted: number;
    sessionsPlanned: number;
    setsLogged: number;
    checkIns: number;
    weeklyGoal: number;
    streak: number;
    streakActive: boolean;
    hasDietPlan: boolean;
    dietTitle: string | null;
    volumeKg: number;
  };
  days: { dateLocal: string; label: string; trained: boolean; checked: boolean }[];
};

function inWeek(dateKey: string, start: string, end: string): boolean {
  return dateKey >= start && dateKey <= end;
}

/** Last 7 local days ending today — week-in-review snapshot. */
export function buildWeekReview(
  guest: GuestStore,
  at: Date = new Date(),
): WeekReview {
  const tz = guest.profile.timezone;
  const todayKey = localDateKey(tz, at);
  const weekStartKey = shiftLocalDateKey(todayKey, -6);
  const snap = buildCheckInSnapshot(guest.checkIn, tz, at);
  const trainerName = resolveTrainerName(guest.buddyProfile);

  const workouts = guest.workouts.filter((w) =>
    inWeek(localDateKey(tz, new Date(w.started_at)), weekStartKey, todayKey),
  );
  const sessionsPlanned = guest.sessions.filter((s) =>
    inWeek(localDateKey(tz, new Date(s.scheduled_at)), weekStartKey, todayKey),
  );
  const sessionsCompleted = sessionsPlanned.filter(
    (s) => s.status === "completed",
  ).length;

  let setsLogged = 0;
  let volumeKg = 0;
  for (const w of workouts) {
    for (const set of w.sets) {
      setsLogged += 1;
      if (set.weight_kg != null && set.reps != null) {
        volumeKg += set.weight_kg * set.reps;
      }
    }
  }

  const trainedDays = new Set(
    workouts.map((w) => localDateKey(tz, new Date(w.started_at))),
  );
  const checkedDays = new Set(guest.checkIn.entries.map((e) => e.dateLocal));

  const days = snap.weekDays.map((d) => ({
    dateLocal: d.dateLocal,
    label: d.label,
    trained: trainedDays.has(d.dateLocal),
    checked: checkedDays.has(d.dateLocal),
  }));

  const journey = buildTrainingJourney({
    profile: guest.profile,
    buddyProfile: guest.buddyProfile,
    checkIn: guest.checkIn,
    workouts: guest.workouts,
    plan: guest.plan,
    timezone: tz,
    journeySync: guest.journeySync,
  });

  const adherence =
    sessionsPlanned.length > 0
      ? sessionsCompleted / sessionsPlanned.length
      : workouts.length > 0
        ? 1
        : 0;

  let tip: string;
  if (workouts.length === 0) {
    tip = `${trainerName}: one short session this week beats a perfect plan you skip. Open Log and start Gym Mode.`;
  } else if (adherence < 0.5) {
    tip = `You showed up ${workouts.length} time${workouts.length === 1 ? "" : "s"} — protect the next slot on Schedule and keep rest honest in Gym Mode.`;
  } else if (!snap.streakActive) {
    tip = `Training is moving. Stack ${Math.max(1, snap.daysToKickstart)} more check-in day${snap.daysToKickstart === 1 ? "" : "s"} to light the streak.`;
  } else if (journey.readyToLevelUp) {
    tip = `Strong week — ${journey.coachLine}`;
  } else if (!guest.dietPlan) {
    tip = `Sessions look solid. Open Diet so meals match ${guest.profile.country_code ?? "your country"} this week.`;
  } else {
    tip = `Keep densifying: hit target reps before adding load. ${journey.coachLine}`;
  }

  const headline =
    workouts.length === 0
      ? "Quiet week"
      : adherence >= 0.8
        ? "Strong week"
        : adherence >= 0.5
          ? "Solid progress"
          : "Partial week";

  const summary =
    workouts.length === 0
      ? "No workouts logged in the last 7 days. Your plan is ready when you are."
      : `Logged ${workouts.length} workout${workouts.length === 1 ? "" : "s"} · ${setsLogged} sets · ${sessionsCompleted}/${Math.max(sessionsPlanned.length, workouts.length)} sessions closed. Check-ins ${snap.weekDone}/${snap.weeklyGoal}.`;

  return {
    weekStartKey,
    weekEndKey: todayKey,
    trainerName,
    headline,
    summary,
    tip,
    stats: {
      workoutsLogged: workouts.length,
      sessionsCompleted,
      sessionsPlanned: sessionsPlanned.length,
      setsLogged,
      checkIns: snap.weekDone,
      weeklyGoal: snap.weeklyGoal,
      streak: snap.streak,
      streakActive: snap.streakActive,
      hasDietPlan: Boolean(guest.dietPlan),
      dietTitle: guest.dietPlan?.title ?? null,
      volumeKg: Math.round(volumeKg),
    },
    days,
  };
}

/** True on Sunday local (for home nudge). */
export function isLocalSunday(timezone: string, at: Date = new Date()): boolean {
  const key = localDateKey(timezone, at);
  // Parse as local noon then get weekday via ISO day in that key's calendar
  const [y, m, d] = key.split("-").map(Number);
  const utcGuess = new Date(Date.UTC(y!, m! - 1, d!, 12, 0, 0));
  // weekday of the civil date — use the date string's UTC noon weekday which matches civil for most zones
  return utcGuess.getUTCDay() === 0;
}
