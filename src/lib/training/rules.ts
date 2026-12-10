/**
 * Research-backed programming rules (see docs/training.md for sources).
 * Pure data + small helpers so the curated generator, the AI validator and
 * the chat guidance all share one source of truth.
 */
import type { ExperienceLevel, Goal } from "@/types/database";
import type { Muscle, Split, SplitPreference } from "./types";

export type Dose = {
  /** Rep range for main compound lifts. */
  compound: [number, number];
  /** Rep range for accessories / isolation. */
  accessory: [number, number];
  rest_compound: number;
  rest_accessory: number;
  /** Reps in reserve target (compound, accessory). */
  rir: [number, number];
  /** Sets per exercise (compound, accessory). */
  sets: [number, number];
};

/** Goal × level dose table (ACSM 2009/2026, NSCA, Schoenfeld). */
export function doseFor(goal: Goal | null, level: ExperienceLevel | null): Dose {
  const g = goal ?? "general_fitness";
  const l = level ?? "beginner";
  const beginner = l === "beginner";
  const advanced = l === "advanced";
  switch (g) {
    case "strength":
      return {
        compound: beginner ? [5, 8] : advanced ? [3, 5] : [4, 6],
        accessory: [8, 12],
        rest_compound: beginner ? 150 : 180,
        rest_accessory: 90,
        rir: beginner ? [3, 2] : [2, 1],
        sets: beginner ? [3, 2] : [4, 3],
      };
    case "muscle":
      return {
        compound: beginner ? [8, 12] : [6, 10],
        accessory: [10, 15],
        rest_compound: 120,
        rest_accessory: 75,
        rir: beginner ? [3, 2] : advanced ? [1, 0] : [2, 1],
        sets: beginner ? [3, 2] : [3, 3],
      };
    case "fat_loss":
      return {
        compound: [8, 12],
        accessory: [12, 15],
        rest_compound: 90,
        rest_accessory: 60,
        rir: beginner ? [3, 2] : [2, 1],
        sets: beginner ? [2, 2] : [3, 2],
      };
    default:
      return {
        compound: [8, 12],
        accessory: [10, 15],
        rest_compound: 90,
        rest_accessory: 60,
        rir: beginner ? [3, 3] : [2, 2],
        sets: beginner ? [2, 2] : [3, 2],
      };
  }
}

/** Weekly hard sets per muscle group (Schoenfeld 2017 dose-response; ACSM 2026 ≥10). */
export function weeklySetRange(level: ExperienceLevel | null, goal: Goal | null): [number, number] {
  const l = level ?? "beginner";
  if (goal === "general_fitness" || goal === "fat_loss") {
    return l === "beginner" ? [4, 10] : l === "intermediate" ? [6, 14] : [8, 16];
  }
  return l === "beginner" ? [6, 12] : l === "intermediate" ? [10, 18] : [12, 22];
}

export const MAJOR_MUSCLES: Muscle[] = [
  "quads",
  "glutes",
  "hamstrings",
  "chest",
  "back",
  "shoulders",
];

/** Split by days/week + level, honouring the athlete's preference when it is sensible. */
export function chooseSplit(
  days: number,
  level: ExperienceLevel | null,
  pref: SplitPreference | null,
): Split {
  const d = Math.min(6, Math.max(1, Math.round(days)));
  const l = level ?? "beginner";
  if (pref && pref !== "auto") {
    if (pref === "full_body") return "full_body";
    if (pref === "upper_lower" && d >= 2) return "upper_lower";
    if (pref === "push_pull_legs" && d >= 3) return "push_pull_legs";
    if (pref === "body_part" && d >= 4 && l !== "beginner") return "body_part";
  }
  if (d <= 3) return "full_body";
  if (d === 4) return "upper_lower";
  if (l === "beginner") return d === 5 ? "upper_lower" : "push_pull_legs";
  return d === 5 ? "upper_lower" : "push_pull_legs";
}

export const SPLIT_NAMES: Record<Split, string> = {
  full_body: "Full body",
  upper_lower: "Upper / lower",
  push_pull_legs: "Push / pull / legs",
  body_part: "Body-part split",
};

/** Deload cadence (weeks). Beginners progress fast and rarely need planned deloads. */
export function deloadEveryWeeks(level: ExperienceLevel | null): number {
  if (level === "advanced") return 5;
  if (level === "intermediate") return 6;
  return 0;
}

/** Load jumps for double progression (NSCA "2-for-2" style). */
export function loadIncrement(input: {
  units: "metric" | "imperial";
  lowerBody: boolean;
  dumbbell: boolean;
  level: ExperienceLevel | null;
}): number {
  const imperial = input.units === "imperial";
  if (input.dumbbell) return imperial ? 5 : 2;
  if (input.lowerBody) {
    if (input.level === "beginner") return imperial ? 10 : 5;
    return imperial ? 5 : 2.5;
  }
  return imperial ? 5 : 2.5;
}

/** Seconds per working rep (incl. setup) for time budgeting. */
export const SECONDS_PER_REP = 4;
export const WARMUP_MINUTES = 8;

export function exerciseMinutes(sets: number, reps: number, rest: number): number {
  const work = Math.max(25, reps * SECONDS_PER_REP);
  return (sets * (work + rest) + 60) / 60;
}

export const TRAINING_RULES: string[] = [
  "Train every major muscle group at least 2× per week (ACSM 2026; Schoenfeld 2016 frequency meta-analysis).",
  "Weekly hard sets per muscle: beginners 6–12, intermediate 10–18, advanced 12–22. ≥10 sets/week drives most hypertrophy (Schoenfeld 2017; ACSM 2026).",
  "Strength: heavier loads (≈80%+ 1RM, 3–6 reps) on main lifts placed first in the session, 2–3+ min rest (ACSM 2026; NSCA).",
  "Hypertrophy: 6–15 reps on most work, 1–3 reps in reserve; going to failure is optional (Refalo 2022; Schoenfeld 2017 load meta-analysis).",
  "Fat loss: keep lifting heavy-ish to keep muscle; moderate reps, shorter rest, plus daily steps/cardio. Diet drives the deficit.",
  "Beginners: full body 2–3×/week, 2–3 sets, simple stable movements, add load every session while form holds (novice linear progression).",
  "Double progression: work up to the top of the rep range on every set, then add the smallest load jump and restart at the bottom.",
  "Stalls: two sessions below the rep range → reduce load ~10% and rebuild; three → swap to a variation.",
  "Deload every 5–6 weeks for intermediate/advanced, or sooner when RPE stays ≥9 and reps drop: cut sets ~40–50%, keep technique crisp (Bell 2023 Delphi).",
  "After 2+ weeks off a lift, restart ~10% lighter; after 4+ weeks, ~20% lighter.",
  "Warm up 5–10 min (light cardio + dynamic mobility) and 1–3 ramp-up sets before the first heavy lift (Fradkin 2010).",
  "Pain rule: train around injuries, never through sharp pain. Swap to friendly variations (box squats, floor press, supported rows) and keep ranges pain-free.",
];
