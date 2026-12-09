import type { Goal, ExperienceLevel, TrainingLocation, Units } from "@/types/database";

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
  onboarding_completed_at: string | null;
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
};

export type GuestPlanDay = {
  id: string;
  sort_order: number;
  label: string;
  focus: string;
  exercises: GuestPlanDayExercise[];
};

export type GuestPlan = {
  id: string;
  name: string;
  template_slug: string;
  is_active: boolean;
  days: GuestPlanDay[];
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
  notes?: string;
};

export type GuestWorkoutSession = {
  id: string;
  user_plan_day_id: string | null;
  scheduled_session_id: string | null;
  started_at: string;
  completed_at: string | null;
  sets: GuestWorkoutSet[];
};

export type GuestEquipment = {
  id: string;
  name: string;
  category: string;
  equipment_tags: string[];
  photo_blob_id: string | null;
  confirmed: boolean;
};

export type GuestStore = {
  version: number;
  profile: GuestProfile;
  exercises: import("@/data/seed-library").SeedExercise[];
  plan: GuestPlan | null;
  sessions: GuestScheduledSession[];
  workouts: GuestWorkoutSession[];
  equipment: GuestEquipment[];
  photoBlobs: Record<string, string>;
};