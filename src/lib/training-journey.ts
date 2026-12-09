import { activeStreak, localDateKey } from "@/lib/check-in";
import {
  goalLabel,
  experienceLabel,
  progressionSuggestion,
} from "@/lib/plan-generator";
import type { BuddyAthleteProfile } from "@/lib/buddy-intro";
import type {
  GuestCheckInState,
  GuestJourneySync,
  GuestPlan,
  GuestProfile,
  GuestWorkoutSession,
} from "@/lib/guest/types";
import type { ExperienceLevel, Goal } from "@/types/database";

export type JourneyPhase =
  | "getting_started"
  | "foundation"
  | "building"
  | "ready_to_level";

export type TrainingJourney = {
  goalLabel: string;
  levelLabel: string;
  placeLabel: string;
  coachLabel: string;
  phase: JourneyPhase;
  phaseLabel: string;
  /** 0–100 readiness within current level */
  progressPct: number;
  workoutsLogged: number;
  checkInStreak: number;
  /** Share of recent working sets that hit/exceeded target intensity */
  strongSetRate: number;
  nextLevel: ExperienceLevel | null;
  readyToLevelUp: boolean;
  coachLine: string;
  /** For Buddy CONTEXT */
  /** Effective training days after journey densification. */
  effectiveDaysPerWeek: number;
  setBonus: number;
  repsBonus: number;
  signals: {
    workouts_logged: number;
    active_streak: number;
    strong_set_rate: number;
    phase: JourneyPhase;
    ready_to_level_up: boolean;
    suggested_level: ExperienceLevel | null;
    effective_days_per_week: number;
    set_bonus: number;
    reps_bonus: number;
  };
};

export type JourneyAdaptation = {
  phase: JourneyPhase;
  level: ExperienceLevel;
  setBonus: number;
  repsBonus: number;
  daysBonus: number;
  fingerprint: string;
};

export function lastWorkingLoad(
  workouts: GuestWorkoutSession[],
  exerciseId: string,
): { weightKg: number; reps: number } | null {
  for (const w of workouts) {
    const sets = w.sets
      .filter((s) => s.exercise_id === exerciseId && s.weight_kg != null)
      .sort((a, b) => b.set_number - a.set_number);
    const best = sets[0];
    if (best?.weight_kg != null) {
      return { weightKg: best.weight_kg, reps: best.reps ?? 0 };
    }
  }
  return null;
}

/** Next-session starting load from history + progressive overload. */
export function suggestedWorkingLoad(input: {
  workouts: GuestWorkoutSession[];
  exerciseId: string;
  repsMin: number;
  repsMax: number;
  fallbackWeight: number;
}): { weightKg: number; reps: number } {
  const last = lastWorkingLoad(input.workouts, input.exerciseId);
  const mid = Math.round((input.repsMin + input.repsMax) / 2);
  if (!last) {
    return { weightKg: input.fallbackWeight, reps: mid };
  }
  if (last.reps >= input.repsMax) {
    const tip = progressionSuggestion({
      lastWeightKg: last.weightKg,
      lastReps: last.reps,
      repsMin: input.repsMin,
      repsMax: input.repsMax,
    });
    return { weightKg: tip.weightKg, reps: input.repsMin };
  }
  return {
    weightKg: last.weightKg,
    reps: Math.min(
      input.repsMax,
      Math.max(input.repsMin, last.reps || mid),
    ),
  };
}

export function computeJourneyAdaptation(
  journey: TrainingJourney,
  profile: GuestProfile,
): JourneyAdaptation {
  const level = profile.experience_level ?? "beginner";
  let setBonus = 0;
  let repsBonus = 0;
  let daysBonus = 0;

  if (journey.phase === "building" || journey.phase === "ready_to_level") {
    setBonus = 1;
  }
  if (journey.strongSetRate >= 35) repsBonus = 1;
  if (journey.strongSetRate >= 55) repsBonus = 2;
  if (
    (journey.phase === "building" || journey.phase === "ready_to_level") &&
    journey.checkInStreak >= 7 &&
    (profile.days_per_week ?? 3) < 5
  ) {
    daysBonus = 1;
  }
  if (journey.phase === "getting_started") {
    setBonus = 0;
    repsBonus = 0;
    daysBonus = 0;
  }

  const fingerprint = `${level}|${journey.phase}|s${setBonus}|r${repsBonus}|d${daysBonus}`;
  return {
    phase: journey.phase,
    level,
    setBonus,
    repsBonus,
    daysBonus,
    fingerprint,
  };
}

export function toJourneySync(
  adapt: JourneyAdaptation,
): GuestJourneySync {
  return {
    phase: adapt.phase,
    level: adapt.level,
    setBonus: adapt.setBonus,
    repsBonus: adapt.repsBonus,
    daysBonus: adapt.daysBonus,
    fingerprint: adapt.fingerprint,
    syncedAt: new Date().toISOString(),
  };
}

export function effectiveDaysPerWeek(
  profile: GuestProfile,
  sync?: GuestJourneySync | null,
): number {
  return Math.min(
    7,
    Math.max(1, (profile.days_per_week ?? 3) + (sync?.daysBonus ?? 0)),
  );
}

function strongSetRate(
  workouts: GuestWorkoutSession[],
  plan: GuestPlan | null,
  /** Strip densification so scoring stays stable after plan adapts. */
  repsBonus = 0,
): number {
  if (!workouts.length || !plan) return 0;
  const repsMaxByEx = new Map<string, number>();
  for (const day of plan.days) {
    for (const ex of day.exercises) {
      repsMaxByEx.set(ex.exercise_id, Math.max(1, ex.reps_max - repsBonus));
    }
  }
  let scored = 0;
  let strong = 0;
  for (const w of workouts.slice(0, 12)) {
    for (const s of w.sets) {
      const max = repsMaxByEx.get(s.exercise_id);
      if (max == null || s.reps == null) continue;
      scored += 1;
      if (s.reps >= max) strong += 1;
    }
  }
  if (!scored) return 0;
  return Math.round((strong / scored) * 100);
}

function phaseFor(input: {
  level: ExperienceLevel;
  workouts: number;
  streak: number;
  strongRate: number;
}): { phase: JourneyPhase; pct: number; ready: boolean; next: ExperienceLevel | null } {
  const { level, workouts, streak, strongRate } = input;

  if (level === "advanced") {
    const pct = Math.min(100, Math.round(workouts / 60 * 100));
    return {
      phase: workouts >= 24 ? "building" : "foundation",
      pct,
      ready: false,
      next: null,
    };
  }

  const next: ExperienceLevel =
    level === "beginner" ? "intermediate" : "advanced";

  // Beginner → intermediate: 12 workouts, some consistency, often hitting top reps
  // Intermediate → advanced: 36 workouts, solid streak history, strong sets
  const needWorkouts = level === "beginner" ? 12 : 36;
  const needStreak = level === "beginner" ? 7 : 14;
  const needStrong = level === "beginner" ? 35 : 45;

  const wScore = Math.min(1, workouts / needWorkouts);
  const sScore = Math.min(1, streak / needStreak);
  const rScore = Math.min(1, strongRate / needStrong);
  const pct = Math.round((wScore * 0.5 + sScore * 0.25 + rScore * 0.25) * 100);

  const ready =
    workouts >= needWorkouts &&
    (streak >= needStreak || workouts >= needWorkouts + 6) &&
    strongRate >= needStrong;

  if (workouts < 3) {
    return { phase: "getting_started", pct: Math.max(pct, 5), ready: false, next };
  }
  if (ready) {
    return { phase: "ready_to_level", pct: 100, ready: true, next };
  }
  if (pct >= 55) {
    return { phase: "building", pct, ready: false, next };
  }
  return { phase: "foundation", pct: Math.max(pct, 8), ready: false, next };
}

function phaseLabel(phase: JourneyPhase): string {
  switch (phase) {
    case "getting_started":
      return "Getting started";
    case "foundation":
      return "Building foundation";
    case "building":
      return "Progressing";
    case "ready_to_level":
      return "Ready to level up";
  }
}

function coachLine(j: {
  phase: JourneyPhase;
  next: ExperienceLevel | null;
  workouts: number;
  needWorkouts: number;
}): string {
  if (j.phase === "getting_started") {
    return "Log a few sessions — loads will adapt from your history.";
  }
  if (j.phase === "ready_to_level" && j.next) {
    return `Strong run. Ready for ${experienceLabel(j.next)} programming.`;
  }
  if (j.phase === "building") {
    return "Keep hitting the top of your rep ranges to unlock heavier weeks.";
  }
  const left = Math.max(0, j.needWorkouts - j.workouts);
  return left > 0
    ? `${left} more logged session${left === 1 ? "" : "s"} toward the next phase.`
    : "Stack consistent check-ins and top-end sets.";
}

export function buildTrainingJourney(input: {
  profile: GuestProfile;
  buddyProfile?: BuddyAthleteProfile | null;
  checkIn: GuestCheckInState;
  workouts: GuestWorkoutSession[];
  plan: GuestPlan | null;
  timezone: string;
  journeySync?: GuestJourneySync | null;
}): TrainingJourney {
  const level = input.profile.experience_level ?? "beginner";
  const goal = input.profile.goal ?? "general_fitness";
  const workoutsLogged = input.workouts.filter((w) => w.completed_at).length;
  const today = localDateKey(input.timezone);
  const streak = activeStreak(input.checkIn.entries, today);
  const strong = strongSetRate(
    input.workouts,
    input.plan,
    input.journeySync?.repsBonus ?? 0,
  );
  const needWorkouts = level === "beginner" ? 12 : level === "intermediate" ? 36 : 60;
  const { phase, pct, ready, next } = phaseFor({
    level,
    workouts: workoutsLogged,
    streak,
    strongRate: strong,
  });

  const place =
    input.profile.training_location === "home"
      ? "Home"
      : input.profile.training_location === "gym"
        ? "Gym"
        : "Training";
  const coach = input.buddyProfile?.coaching_style ?? "balanced";
  const draft: TrainingJourney = {
    goalLabel: goalLabel(goal as Goal),
    levelLabel: experienceLabel(level),
    placeLabel: place,
    coachLabel: `${coach.charAt(0).toUpperCase()}${coach.slice(1)} coach`,
    phase,
    phaseLabel: phaseLabel(phase),
    progressPct: pct,
    workoutsLogged,
    checkInStreak: streak,
    strongSetRate: strong,
    nextLevel: next,
    readyToLevelUp: ready,
    coachLine: coachLine({
      phase,
      next,
      workouts: workoutsLogged,
      needWorkouts,
    }),
    effectiveDaysPerWeek: input.profile.days_per_week ?? 3,
    setBonus: 0,
    repsBonus: 0,
    signals: {
      workouts_logged: workoutsLogged,
      active_streak: streak,
      strong_set_rate: strong,
      phase,
      ready_to_level_up: ready,
      suggested_level: ready ? next : null,
      effective_days_per_week: input.profile.days_per_week ?? 3,
      set_bonus: 0,
      reps_bonus: 0,
    },
  };

  const adapt = computeJourneyAdaptation(draft, input.profile);
  const days = effectiveDaysPerWeek(input.profile, {
    ...adapt,
    syncedAt: "",
  });
  draft.effectiveDaysPerWeek = days;
  draft.setBonus = adapt.setBonus;
  draft.repsBonus = adapt.repsBonus;
  draft.signals.effective_days_per_week = days;
  draft.signals.set_bonus = adapt.setBonus;
  draft.signals.reps_bonus = adapt.repsBonus;

  if (adapt.daysBonus > 0 || adapt.setBonus > 0) {
    draft.coachLine =
      draft.phase === "ready_to_level" && draft.nextLevel
        ? draft.coachLine
        : `Schedule densified to ${days}×/week · +${adapt.setBonus} sets · +${adapt.repsBonus} top reps.`;
  }

  return draft;
}

export function formatJourneyForBuddy(journey: TrainingJourney): string {
  return JSON.stringify(
    {
      ...journey.signals,
      phase_label: journey.phaseLabel,
      progress_pct: journey.progressPct,
      coach_line: journey.coachLine,
      note: "Schedule and plan targets densify with phase (set_bonus/reps_bonus/effective_days). Prescribe from recent logs. Suggest level-up only when ready_to_level_up. Keep advice short.",
    },
    null,
    2,
  );
}
