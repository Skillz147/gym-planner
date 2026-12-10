import type { BuddyAthleteProfile } from "@/lib/buddy-intro";
import type {
  BiologicalSex,
  Goal,
  ExperienceLevel,
  TrainingLocation,
  Units,
} from "@/types/database";

export type GuestProfile = {
  display_name: string;
  timezone: string;
  experience_level: ExperienceLevel | null;
  goal: Goal | null;
  days_per_week: number | null;
  session_length_minutes: number | null;
  preferred_training_times: string[];
  injuries_limitations: string | null;
  training_location: TrainingLocation | null;
  units: Units;
  travel_minutes: number;
  /** ISO-ish country (NG, US, …) — local foods + diet coaching. */
  country_code: string | null;
  /** Body metrics — stored metric; Buddy uses for programming. */
  height_cm: number | null;
  weight_kg: number | null;
  age_years: number | null;
  sex: BiologicalSex | null;
  /** Training preferences that shape the program (curated + AI). */
  equipment_access: import("@/lib/training/types").EquipmentAccess | null;
  injury_areas: import("@/lib/training/types").InjuryArea[];
  focus_areas: import("@/lib/training/types").FocusArea[];
  preferred_split: import("@/lib/training/types").SplitPreference;
  /** Explicit training weekdays (0=Sun … 6=Sat); empty = coach spreads them. */
  training_days: number[];
  onboarding_completed_at: string | null;
};

export type GuestMacros = {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type GuestDietMeal = {
  id: string;
  name: string;
  items: string[];
  notes?: string;
  /** breakfast / lunch / dinner / snack (curated + AI plans). */
  slot?: string;
  macros?: GuestMacros;
};

export type GuestDietDay = {
  id: string;
  label: string;
  meals: GuestDietMeal[];
  training?: boolean;
  totals?: GuestMacros;
};

/** Country-aware meal plan — auto-generated weekly. */
export type GuestDietPlan = {
  id: string;
  title: string;
  goalNote: string;
  country_code: string | null;
  /** ISO week key e.g. 2026-W11 — regenerated when week rolls. */
  weekKey: string;
  updated_at: string;
  days: GuestDietDay[];
  shoppingNotes: string[];
  /** Daily calorie + macro targets the plan was built for. */
  targets?: import("@/lib/nutrition/types").NutritionTargets;
  /** ai = coach-planned, curated = built-in planner, coach = written in chat. */
  source?: "ai" | "curated" | "coach";
  tips?: string[];
  preferences?: import("@/lib/nutrition/types").DietPreference[];
  /** Profile/preference snapshot — plan rebuilds when it drifts. */
  fingerprint?: string;
};

export type GuestPlanDayExercise = {
  id: string;
  exercise_id: string;
  sort_order: number;
  target_sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  notes?: string;
  /** Target reps in reserve. */
  rir?: number;
};

export type GuestPlanDay = {
  id: string;
  sort_order: number;
  label: string;
  focus: string;
  exercises: GuestPlanDayExercise[];
  warmup?: string;
  est_minutes?: number;
};

export type GuestPlan = {
  id: string;
  name: string;
  template_slug: string;
  is_active: boolean;
  days: GuestPlanDay[];
  /** ai = coach-planned, curated = built-in planner. */
  source?: "ai" | "curated";
  split?: string;
  rationale?: string[];
  tips?: string[];
  weekly_sets?: Record<string, number>;
  deload_every_weeks?: number;
  created_at?: string;
  /** Profile/equipment snapshot — program rebuilds when it drifts. */
  fingerprint?: string;
  last_deload_at?: string | null;
  deload_until?: string | null;
};

export type GuestScheduledSession = {
  id: string;
  user_plan_day_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: "planned" | "completed" | "skipped" | "missed";
  is_rest_day: boolean;
  is_one_off: boolean;
  recurrence: { dayOfWeek: number; timeLocal: string } | null;
  notes?: string;
};

export type GuestWorkoutSet = {
  id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  /** Rate of perceived exertion 6–10 (optional). */
  rpe?: number | null;
  notes?: string;
};

export type GuestWorkoutSession = {
  id: string;
  user_plan_day_id: string | null;
  scheduled_session_id: string | null;
  started_at: string;
  completed_at: string | null;
  sets: GuestWorkoutSet[];
  /** Coach review written after the session (rules first, AI when available). */
  feedback?: import("@/lib/training/types").SessionFeedback;
  day_label?: string;
  /** Set for on-demand sessions outside the weekly program. */
  extra?: {
    focus: string[];
    partner?: boolean;
    minutes?: number;
    source?: "ai" | "rules";
    exercises: {
      exercise_id: string;
      sets: number;
      reps_min: number;
      reps_max: number;
      rest_seconds: number;
      rir: number;
    }[];
  };
};

export type GuestEquipment = {
  id: string;
  name: string;
  category: string;
  equipment_tags: string[];
  photo_blob_id: string | null;
  identified_by_ai: boolean;
  confirmed: boolean;
};

export type GuestGym = {
  id: string;
  name: string;
  is_home: boolean;
  notes?: string;
  equipment: GuestEquipment[];
  /** Optional starting point ("Full gym" …); scanned gear adds to it. */
  base_access?: import("@/lib/training/types").EquipmentAccess | null;
  /** The place the weekly program is planned for. */
  is_default?: boolean;
};

export type CheckInRewardId =
  | "first_checkin"
  | "streak_3"
  | "streak_7"
  | "streak_14"
  | "streak_30"
  | "streak_60"
  | "streak_100"
  | "week_perfect"
  | "perfect_weeks_4"
  | "workouts_12"
  | "workouts_36"
  | "iron_will"
  | "comeback";

export type GuestCheckIn = {
  id: string;
  dateLocal: string;
  checkedAt: string;
  note?: string;
};

export type GuestTrophy = {
  id: CheckInRewardId;
  earnedAt: string;
  prestige: number;
};

export type GuestCheckInState = {
  entries: GuestCheckIn[];
  /** Target check-ins per rolling 7 days (1–7). */
  weeklyGoal: number;
  /** Personal streak target. */
  streakGoal: number;
  /** Prestige points — only from hard trophies. */
  points: number;
  /** Earned trophies (source of truth). */
  trophies: GuestTrophy[];
  /** @deprecated kept for migration / sync payload */
  unlockedRewardIds: CheckInRewardId[];
  /** @deprecated kept for migration / sync payload */
  claimedRewardIds: CheckInRewardId[];
};

/** Snapshot of journey-driven plan/schedule adaptations. */
export type GuestJourneySync = {
  phase: string;
  level: string;
  setBonus: number;
  repsBonus: number;
  daysBonus: number;
  fingerprint: string;
  syncedAt: string;
};

export type GuestStore = {
  version: number;
  profile: GuestProfile;
  buddyProfile: BuddyAthleteProfile;
  checkIn: GuestCheckInState;
  exercises: import("@/data/seed-library").SeedExercise[];
  plan: GuestPlan | null;
  sessions: GuestScheduledSession[];
  workouts: GuestWorkoutSession[];
  /** Places you train — each has its own equipment inventory. */
  gyms: GuestGym[];
  photoBlobs: Record<string, string>;
  /** Country-aware diet Buddy schedules/updates. */
  dietPlan: GuestDietPlan | null;
  /** Diet filters (vegetarian, no pork, …) chosen on the diet sheet. */
  dietPreferences?: import("@/lib/nutrition/types").DietPreference[];
  /** Which coach reminders the athlete wants + morning briefing time. */
  reminderPrefs?: import("@/lib/coach-notifications").ReminderPrefs;
  /** Keeps schedule/log densification in sync with journey phase. */
  journeySync?: GuestJourneySync;
  /** On-demand session waiting to be done (Train now). */
  quickSession?: import("@/lib/training/types").QuickSessionPlan | null;
  /** @deprecated migrated into gyms[].equipment */
  equipment?: GuestEquipment[];
};