/** Shared types for the curated training module (programs, library, progression). */
import type { ExperienceLevel, Goal, TrainingLocation, Units } from "@/types/database";

export const INJURY_AREAS = [
  "knee",
  "lower_back",
  "shoulder",
  "hip",
  "wrist",
  "elbow",
  "neck",
  "ankle",
] as const;
export type InjuryArea = (typeof INJURY_AREAS)[number];

export const INJURY_LABELS: Record<InjuryArea, string> = {
  knee: "Knee",
  lower_back: "Lower back",
  shoulder: "Shoulder",
  hip: "Hip",
  wrist: "Wrist",
  elbow: "Elbow",
  neck: "Neck",
  ankle: "Ankle",
};

export const FOCUS_AREAS = [
  "glutes",
  "legs",
  "chest",
  "back",
  "shoulders",
  "arms",
  "core",
  "conditioning",
] as const;
export type FocusArea = (typeof FOCUS_AREAS)[number];

export const FOCUS_LABELS: Record<FocusArea, string> = {
  glutes: "Glutes",
  legs: "Legs",
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
  conditioning: "Fitness / cardio",
};

export const EQUIPMENT_ACCESS = ["full_gym", "basic_gym", "dumbbells", "bodyweight"] as const;
export type EquipmentAccess = (typeof EQUIPMENT_ACCESS)[number];

export const EQUIPMENT_ACCESS_LABELS: Record<EquipmentAccess, { label: string; hint: string }> = {
  full_gym: { label: "Full gym", hint: "Barbells, racks, cables, machines." },
  basic_gym: { label: "Basic gym", hint: "Dumbbells, bench, a few machines." },
  dumbbells: { label: "Dumbbells", hint: "A pair of dumbbells at home." },
  bodyweight: { label: "No equipment", hint: "Bodyweight, maybe a band." },
};

export const SPLITS = ["auto", "full_body", "upper_lower", "push_pull_legs", "body_part"] as const;
export type SplitPreference = (typeof SPLITS)[number];
export type Split = Exclude<SplitPreference, "auto">;

export const SPLIT_LABELS: Record<SplitPreference, string> = {
  auto: "Let my coach choose",
  full_body: "Full body",
  upper_lower: "Upper / lower",
  push_pull_legs: "Push / pull / legs",
  body_part: "Body-part split",
};

export type MovementPattern =
  | "squat"
  | "hinge"
  | "lunge"
  | "horizontal_push"
  | "vertical_push"
  | "horizontal_pull"
  | "vertical_pull"
  | "glute"
  | "hamstring_iso"
  | "quad_iso"
  | "calf"
  | "biceps"
  | "triceps"
  | "lateral_delt"
  | "rear_delt"
  | "chest_iso"
  | "core"
  | "carry"
  | "conditioning";

export type Muscle =
  | "quads"
  | "glutes"
  | "hamstrings"
  | "calves"
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "core";

/** Library entry. `equipment_tags` are ALL required (bodyweight = none). */
export type LibraryExercise = {
  id: string;
  slug: string;
  name: string;
  /** Muscles trained (first = primary). */
  muscle_groups: Muscle[];
  pattern: MovementPattern;
  equipment_tags: string[];
  /** 1 = beginner-friendly, 2 = needs some practice, 3 = technical. */
  level: 1 | 2 | 3;
  difficulty: "beginner" | "intermediate" | "advanced";
  compound: boolean;
  /** False for bodyweight moves where you progress reps / variation, not load. */
  loadable: boolean;
  /** Injury areas this movement commonly aggravates. */
  avoid: InjuryArea[];
  /** Injury areas this is a good, gentler option for. */
  friendly: InjuryArea[];
  /** Seconds — for holds/carries the "reps" are seconds. */
  timed?: boolean;
  instructions?: string;
};

export type TrainingProfile = {
  goal: Goal | null;
  experience_level: ExperienceLevel | null;
  days_per_week: number | null;
  session_length_minutes: number | null;
  training_location: TrainingLocation | null;
  equipment_access: EquipmentAccess | null;
  /** Tags from the athlete's own gym inventory (overrides access presets when present). */
  equipment_tags?: string[];
  injury_areas: InjuryArea[];
  injuries_text?: string | null;
  focus_areas: FocusArea[];
  preferred_split: SplitPreference | null;
  /** 0=Sun … 6=Sat, optional explicit training weekdays. */
  training_days: number[];
  units: Units;
  sex?: "female" | "male" | "unspecified" | null;
  age_years?: number | null;
  weight_kg?: number | null;
};

export type ProgramExercise = {
  exercise_id: string;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  /** Target reps in reserve (how many reps you could still do). */
  rir: number;
  notes?: string;
};

export type ProgramDay = {
  label: string;
  focus: string;
  warmup: string;
  exercises: ProgramExercise[];
  est_minutes: number;
};

export type ResolvedProgram = {
  name: string;
  split: Split;
  source: "ai" | "curated";
  days: ProgramDay[];
  /** Weekly hard sets per muscle. */
  weekly_sets: Partial<Record<Muscle, number>>;
  rationale: string[];
  tips: string[];
  /** Planned deload cadence in weeks (0 = only when fatigue says so). */
  deload_every_weeks: number;
};

export type LoggedSet = {
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rpe?: number | null;
};

export type LoggedSession = {
  id: string;
  started_at: string;
  completed_at: string | null;
  sets: LoggedSet[];
};

export type TargetStatus = "start" | "increase" | "hold" | "add_reps" | "reduce" | "deload" | "return" | "swap";

export type NextTarget = {
  exercise_id: string;
  sets: number;
  reps: number;
  reps_min: number;
  reps_max: number;
  weight: number | null;
  rest_seconds: number;
  rir: number;
  status: TargetStatus;
  /** Short plain-English reason shown in Log / Schedule. */
  reason: string;
};

export type SessionFeedback = {
  headline: string;
  message: string;
  highlights: string[];
  adjustments: string[];
  source: "ai" | "rules";
  created_at: string;
};

// ── On-demand ("Train now") sessions ────────────────────────────────────

export const QUICK_FOCUS = [
  "chest",
  "shoulders",
  "back",
  "arms",
  "legs",
  "glutes",
  "core",
  "full_body",
] as const;
export type QuickFocus = (typeof QUICK_FOCUS)[number];

export const QUICK_FOCUS_LABELS: Record<QuickFocus, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  back: "Back",
  arms: "Arms",
  legs: "Legs",
  glutes: "Glutes",
  core: "Core",
  full_body: "Full body",
};

export type QuickSessionRequest = {
  focus: QuickFocus[];
  minutes: number;
  equipment_access: EquipmentAccess | null;
  training_location: TrainingLocation | null;
  partner: boolean;
  /** Free-text wish, e.g. "heavy bench today". */
  note?: string;
  /** Gear at the chosen place (overrides the preset when present). */
  equipment_tags?: string[];
  place_id?: string | null;
  place_name?: string | null;
};

export type MuscleFatigue = { muscle: Muscle; sets: number; hours_ago: number };

/** A one-off session the athlete asked for right now (not part of the weekly program). */
export type QuickSessionPlan = {
  id: string;
  created_at: string;
  source: "ai" | "rules";
  label: string;
  focus: QuickFocus[];
  minutes: number;
  partner: boolean;
  equipment_access: EquipmentAccess | null;
  training_location: TrainingLocation | null;
  place_name?: string | null;
  warmup: string;
  exercises: ProgramExercise[];
  est_minutes: number;
  /** Fatigue flags, partner tips, coach notes. */
  notes: string[];
  fatigue: MuscleFatigue[];
};
