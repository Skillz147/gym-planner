/**
 * Snapshot of everything the coach needs to personalise reminders — built from
 * the local store, used on-device and mirrored to the account so the server
 * cron can send the same personal pushes.
 */
import { localDateKey } from "@/lib/check-in";
import { resolveTrainerName } from "@/lib/buddy-intro";
import {
  computeWeekStats,
  normalizeReminderPrefs,
  type CoachNotifyInput,
  type CoachSession,
  type ReminderPrefs,
} from "@/lib/coach-notifications";
import type { GuestStore } from "@/lib/guest/types";
import { computeNutritionTargets } from "@/lib/nutrition/targets";
import { resolveSessionWorkout } from "@/lib/session-workout";
import { EXERCISE_BY_ID } from "@/lib/training/library";
import { historyFor } from "@/lib/training/progression";
import { injuriesFromStore, sessionSummary, toLoggedSessions } from "@/lib/training/store";

export function reminderPrefsFromStore(store: GuestStore): ReminderPrefs {
  return normalizeReminderPrefs(store.reminderPrefs, store.buddyProfile?.accountability);
}

export function coachSessionsFromStore(store: GuestStore, limit = 14): CoachSession[] {
  const now = Date.now();
  return store.sessions
    .filter((s) => s.status === "planned" && new Date(s.scheduled_at).getTime() > now - 6 * 3600_000)
    .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at))
    .slice(0, limit)
    .map((s) => {
      const w = resolveSessionWorkout(store, s);
      return {
        id: s.id,
        scheduled_at: s.scheduled_at,
        status: s.status,
        title: w?.title ?? null,
        summary: w ? sessionSummary(store, w.planDay) : null,
        minutes: s.duration_minutes,
      };
    });
}

/** Best lift improvement this week, e.g. "Goblet Squat up to 20 kg". */
export function weekHighlight(store: GuestStore): string | null {
  const history = toLoggedSessions(store.workouts);
  const weekAgo = Date.now() - 7 * 86_400_000;
  const recent = history.filter((h) => h.completed_at && +new Date(h.started_at) > weekAgo);
  for (const s of recent) {
    for (const set of s.sets) {
      const past = historyFor(history, set.exercise_id).filter((p) => +new Date(p.at) <= weekAgo);
      const prevBest = past.length
        ? Math.max(...past.flatMap((p) => p.sets.map((x) => x.weight_kg ?? 0)))
        : null;
      if (prevBest != null && (set.weight_kg ?? 0) > prevBest && prevBest > 0) {
        const name = EXERCISE_BY_ID.get(set.exercise_id)?.name ?? "A lift";
        return `${name} up to ${set.weight_kg} ${store.profile.units === "imperial" ? "lb" : "kg"}`;
      }
    }
  }
  return null;
}

export function coachNotifyInputFromStore(store: GuestStore, now = new Date()): CoachNotifyInput {
  const tz = store.profile.timezone;
  const targets =
    store.dietPlan?.targets ??
    computeNutritionTargets({
      goal: store.profile.goal,
      experience_level: store.profile.experience_level,
      days_per_week: store.profile.days_per_week,
      session_length_minutes: store.profile.session_length_minutes,
      height_cm: store.profile.height_cm,
      weight_kg: store.profile.weight_kg,
      age_years: store.profile.age_years,
      sex: store.profile.sex,
      country_code: store.profile.country_code,
    });
  return {
    timezone: tz,
    trainerName: resolveTrainerName(store.buddyProfile),
    preferredName: store.buddyProfile?.preferred_name || store.profile.display_name,
    style: store.buddyProfile?.coaching_style ?? "balanced",
    goal: store.profile.goal,
    prefs: reminderPrefsFromStore(store),
    sessions: coachSessionsFromStore(store),
    loggedDates: [
      ...new Set(
        store.workouts
          .filter((w) => w.completed_at)
          .slice(0, 30)
          .map((w) => localDateKey(tz, new Date(w.started_at))),
      ),
    ],
    travelMinutes: store.profile.travel_minutes,
    atGym: store.profile.training_location !== "home",
    nutrition: { kcal: targets.kcal, protein_g: targets.protein_g, water_l: targets.water_l },
    injuries: injuriesFromStore(store),
    week: computeWeekStats({
      timezone: tz,
      sessions: store.sessions,
      workouts: store.workouts,
      now,
      highlight: weekHighlight(store),
    }),
    now,
  };
}

/** JSON mirrored to profiles.coach_state for server-side pushes. */
export function coachStateForRemote(store: GuestStore) {
  const input = coachNotifyInputFromStore(store);
  return {
    v: 1,
    prefs: input.prefs,
    style: input.style,
    goal: input.goal,
    preferred_name: input.preferredName,
    trainer_name: input.trainerName,
    nutrition: input.nutrition,
    injuries: input.injuries,
    week: input.week,
    logged_dates: input.loggedDates,
    at_gym: input.atGym,
    program: store.plan
      ? { name: store.plan.name, source: store.plan.source ?? "curated", split: store.plan.split ?? null }
      : null,
    updated_at: new Date().toISOString(),
  };
}

export type RemoteCoachState = ReturnType<typeof coachStateForRemote>;
