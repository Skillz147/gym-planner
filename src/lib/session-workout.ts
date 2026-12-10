import { localDateKey } from "@/lib/check-in";
import type {
  GuestPlanDay,
  GuestPlanDayExercise,
  GuestScheduledSession,
  GuestStore,
} from "@/lib/guest/types";

export type SessionWorkout = {
  session: GuestScheduledSession;
  planDay: GuestPlanDay;
  title: string;
  lifts: string[];
  exercises: GuestPlanDayExercise[];
};

function titleForDay(day: GuestPlanDay): string {
  const raw =
    day.label.replace(/^workout\s+[a-z]\b[:\s-]*/i, "").trim() ||
    day.focus.replace(/^full body\s*[—–-]\s*/i, "").trim() ||
    "Training";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** Resolve the plan day + lifts for a scheduled session (Schedule ↔ Log link). */
export function resolveSessionWorkout(
  guest: GuestStore,
  session: GuestScheduledSession,
): SessionWorkout | null {
  if (!guest.plan?.days.length) return null;
  const planDays = [...guest.plan.days].sort((a, b) => a.sort_order - b.sort_order);

  let planDay =
    (session.user_plan_day_id
      ? planDays.find((d) => d.id === session.user_plan_day_id)
      : undefined) ?? undefined;

  // Orphaned after plan rebuild: rematch by order among upcoming auto sessions
  if (!planDay) {
    const upcoming = guest.sessions
      .filter((s) => s.status === "planned")
      .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
    const idx = upcoming.findIndex((s) => s.id === session.id);
    planDay = planDays[(idx >= 0 ? idx : 0) % planDays.length];
  }
  if (!planDay) return null;

  const exercises = [...planDay.exercises].sort((a, b) => a.sort_order - b.sort_order);
  const lifts = exercises
    .map((ex) => guest.exercises.find((e) => e.id === ex.exercise_id)?.name)
    .filter((n): n is string => Boolean(n));

  return {
    session,
    planDay,
    title: titleForDay(planDay),
    lifts,
    exercises,
  };
}

export type ActiveLogTarget = {
  session: GuestScheduledSession;
  planDay: GuestPlanDay;
  title: string;
  lifts: string[];
  exercises: GuestPlanDayExercise[];
  isToday: boolean;
  alreadyLogged: boolean;
  /** Present for an on-demand (Train now) session. */
  quick?: import("@/lib/training/types").QuickSessionPlan;
};

/** Gym Mode target for an on-demand session (not tied to the schedule). */
export function quickSessionTarget(
  guest: GuestStore,
  plan: import("@/lib/training/types").QuickSessionPlan,
): ActiveLogTarget {
  const exercises: GuestPlanDayExercise[] = plan.exercises.map((e, i) => ({
    id: `${plan.id}-${i}`,
    exercise_id: e.exercise_id,
    sort_order: i + 1,
    target_sets: e.sets,
    reps_min: e.reps_min,
    reps_max: e.reps_max,
    rest_seconds: e.rest_seconds,
    rir: e.rir,
    notes: e.notes,
  }));
  const planDay: GuestPlanDay = {
    id: plan.id,
    sort_order: 0,
    label: plan.label,
    focus: plan.label,
    warmup: plan.warmup,
    est_minutes: plan.est_minutes,
    exercises,
  };
  const session: GuestScheduledSession = {
    id: plan.id,
    user_plan_day_id: null,
    scheduled_at: plan.created_at,
    duration_minutes: plan.est_minutes,
    status: "planned",
    is_rest_day: false,
    is_one_off: true,
    recurrence: null,
  };
  return {
    session,
    planDay,
    title: plan.label,
    lifts: exercises
      .map((ex) => guest.exercises.find((e) => e.id === ex.exercise_id)?.name)
      .filter((n): n is string => Boolean(n)),
    exercises,
    isToday: true,
    alreadyLogged: false,
    quick: plan,
  };
}

/**
 * Log always follows Schedule: today's booked session, else the next upcoming one.
 * Exercises come from that session's plan day — same source Schedule displays.
 */
export function resolveActiveLogTarget(
  guest: GuestStore,
  now = new Date(),
): ActiveLogTarget | null {
  if (!guest.plan?.days.length) return null;
  const tz = guest.profile.timezone;
  const today = localDateKey(tz, now);

  const planned = guest.sessions
    .filter((s) => s.status === "planned")
    .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));

  if (!planned.length) return null;

  const todaySession =
    planned.find((s) => localDateKey(tz, new Date(s.scheduled_at)) === today) ?? null;
  const session = todaySession ?? planned[0]!;
  const workout = resolveSessionWorkout(guest, session);
  if (!workout) return null;

  const alreadyLogged = guest.workouts.some((w) => {
    if (w.scheduled_session_id === session.id) return true;
    const day = localDateKey(tz, new Date(w.started_at));
    return (
      day === localDateKey(tz, new Date(session.scheduled_at)) &&
      w.user_plan_day_id === workout.planDay.id
    );
  });

  return {
    session,
    planDay: workout.planDay,
    title: workout.title,
    lifts: workout.lifts,
    exercises: workout.exercises,
    isToday: Boolean(todaySession),
    alreadyLogged,
  };
}

/** True if any upcoming session points at a missing plan day (needs rebuild). */
export function hasOrphanedSessions(guest: GuestStore): boolean {
  if (!guest.plan?.days.length) return false;
  const ids = new Set(guest.plan.days.map((d) => d.id));
  return guest.sessions.some(
    (s) =>
      s.status === "planned" &&
      s.user_plan_day_id &&
      !ids.has(s.user_plan_day_id),
  );
}
