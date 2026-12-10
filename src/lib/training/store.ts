/**
 * Bridges the local store and the training module: profile → TrainingProfile,
 * program → GuestPlan, per-exercise targets for Log / Gym Mode / Schedule.
 */
import type {
  GuestPlan,
  GuestPlanDay,
  GuestPlanDayExercise,
  GuestStore,
  GuestWorkoutSession,
} from "@/lib/guest/types";
import { EXERCISE_BY_ID } from "./library";
import { injuriesFor } from "./generator";
import { deloadStatus, formatReps, nextTargetFor } from "./progression";
import type { LoggedSession, NextTarget, ResolvedProgram, TrainingProfile } from "./types";

/** Equipment tags from the gym the athlete trains at (when they've saved gear). */
export function gymEquipmentTags(store: Pick<GuestStore, "gyms" | "profile">): string[] {
  const gyms = store.gyms ?? [];
  if (!gyms.length) return [];
  const home = store.profile.training_location === "home";
  const gym = gyms.find((g) => g.is_home === home) ?? gyms[0]!;
  const tags = new Set<string>();
  for (const eq of gym.equipment ?? []) {
    if (eq.confirmed === false) continue;
    for (const t of eq.equipment_tags ?? []) if (t && t !== "other") tags.add(t);
  }
  tags.delete("bodyweight");
  return tags.size >= 2 ? [...tags].sort() : [];
}

export function trainingProfileFromStore(store: GuestStore): TrainingProfile {
  const p = store.profile;
  return {
    goal: p.goal,
    experience_level: p.experience_level,
    days_per_week: p.training_days?.length ? p.training_days.length : p.days_per_week,
    session_length_minutes: p.session_length_minutes,
    training_location: p.training_location,
    equipment_access: p.equipment_access ?? null,
    equipment_tags: gymEquipmentTags(store),
    injury_areas: p.injury_areas ?? [],
    injuries_text: p.injuries_limitations,
    focus_areas: p.focus_areas ?? [],
    preferred_split: p.preferred_split ?? "auto",
    training_days: p.training_days ?? [],
    units: p.units,
    sex: p.sex,
    age_years: p.age_years,
    weight_kg: p.weight_kg,
  };
}

export function trainingFingerprint(store: GuestStore): string {
  const t = trainingProfileFromStore(store);
  return JSON.stringify([
    t.goal,
    t.experience_level,
    t.days_per_week,
    t.session_length_minutes,
    t.training_location,
    t.equipment_access,
    t.equipment_tags,
    [...t.injury_areas].sort(),
    (t.injuries_text ?? "").trim().toLowerCase(),
    [...t.focus_areas].sort(),
    t.preferred_split,
  ]);
}

export function programToGuestPlan(
  program: ResolvedProgram,
  meta: { fingerprint: string; previous?: GuestPlan | null },
): GuestPlan {
  const prev = meta.previous;
  return {
    id: crypto.randomUUID(),
    name: program.name,
    template_slug: `${program.source}-${program.split}`,
    is_active: true,
    source: program.source,
    split: program.split,
    rationale: program.rationale,
    tips: program.tips,
    weekly_sets: program.weekly_sets as Record<string, number>,
    deload_every_weeks: program.deload_every_weeks,
    created_at: new Date().toISOString(),
    fingerprint: meta.fingerprint,
    last_deload_at: prev?.last_deload_at ?? null,
    deload_until: prev?.deload_until ?? null,
    days: program.days.map((d, i) => ({
      id: crypto.randomUUID(),
      sort_order: i + 1,
      label: d.label,
      focus: d.focus,
      warmup: d.warmup,
      est_minutes: d.est_minutes,
      exercises: d.exercises.map((e, j) => ({
        id: crypto.randomUUID(),
        exercise_id: e.exercise_id,
        sort_order: j + 1,
        target_sets: e.sets,
        reps_min: e.reps_min,
        reps_max: e.reps_max,
        rest_seconds: e.rest_seconds,
        rir: e.rir,
        notes: e.notes,
      })),
    })),
  };
}

export function toLoggedSessions(workouts: GuestWorkoutSession[]): LoggedSession[] {
  return workouts.map((w) => ({
    id: w.id,
    started_at: w.started_at,
    completed_at: w.completed_at,
    sets: w.sets.map((s) => ({
      exercise_id: s.exercise_id,
      set_number: s.set_number,
      reps: s.reps,
      weight_kg: s.weight_kg,
      rpe: s.rpe ?? null,
    })),
  }));
}

export function currentDeload(store: GuestStore, now = new Date()) {
  return deloadStatus({
    history: toLoggedSessions(store.workouts),
    startedAt: store.plan?.created_at ?? null,
    everyWeeks: store.plan?.deload_every_weeks ?? 0,
    deloadUntil: store.plan?.deload_until ?? null,
    lastDeloadAt: store.plan?.last_deload_at ?? null,
    now,
  });
}

/** Next targets for every exercise of a plan day (Log, Gym Mode, Schedule). */
export function targetsForDay(
  store: GuestStore,
  day: Pick<GuestPlanDay, "exercises">,
  now = new Date(),
): Map<string, NextTarget> {
  const history = toLoggedSessions(store.workouts);
  const deload = currentDeload(store, now).active;
  const out = new Map<string, NextTarget>();
  for (const row of day.exercises) {
    out.set(row.exercise_id, targetForRow(row, history, store, deload, now));
  }
  return out;
}

function targetForRow(
  row: GuestPlanDayExercise,
  history: LoggedSession[],
  store: GuestStore,
  deload: boolean,
  now: Date,
): NextTarget {
  return nextTargetFor(
    {
      exercise_id: row.exercise_id,
      sets: row.target_sets,
      reps_min: row.reps_min,
      reps_max: row.reps_max,
      rest_seconds: row.rest_seconds,
      rir: row.rir ?? 2,
    },
    history,
    {
      units: store.profile.units,
      level: store.profile.experience_level,
      goal: store.profile.goal,
      deload,
      now,
    },
  );
}

export function formatLoad(weight: number | null, units: "metric" | "imperial"): string {
  if (weight == null) return "bodyweight";
  return `${Math.round(weight * 10) / 10} ${units === "imperial" ? "lb" : "kg"}`;
}

/** "Goblet Squat 3×8–10 @ 16 kg · Floor Press · Row" — used in reminders. */
export function sessionSummary(
  store: GuestStore,
  day: GuestPlanDay,
  maxLifts = 3,
): string {
  const targets = targetsForDay(store, day);
  const rows = [...day.exercises].sort((a, b) => a.sort_order - b.sort_order);
  return rows
    .slice(0, maxLifts)
    .map((r, i) => {
      const name = EXERCISE_BY_ID.get(r.exercise_id)?.name ?? store.exercises.find((e) => e.id === r.exercise_id)?.name ?? "Lift";
      if (i > 0) return name;
      const t = targets.get(r.exercise_id);
      const load = t?.weight != null ? ` @ ${formatLoad(t.weight, store.profile.units)}` : "";
      return `${name} ${t?.sets ?? r.target_sets}×${formatReps(r.exercise_id, r.reps_min, r.reps_max)}${load}`;
    })
    .join(" · ");
}

export function injuriesFromStore(store: GuestStore) {
  return injuriesFor({
    injury_areas: store.profile.injury_areas ?? [],
    injuries_text: store.profile.injuries_limitations,
  });
}
