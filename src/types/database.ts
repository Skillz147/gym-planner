export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type Goal = "general_fitness" | "fat_loss" | "muscle" | "strength";
export type TrainingLocation = "gym" | "home";
export type Units = "metric" | "imperial";

export type Profile = {
  id: string;
  display_name: string | null;
  timezone: string;
  experience_level: ExperienceLevel | null;
  goal: Goal | null;
  days_per_week: number | null;
  session_length_minutes: number | null;
  preferred_training_times: string[];
  injuries_limitations: string | null;
  training_location: TrainingLocation | null;
  units: Units;
  travel_minutes: number | null;
  onboarding_completed_at: string | null;
};

export type Exercise = {
  id: string;
  slug: string;
  name: string;
  equipment_tags: string[];
  muscle_groups: string[];
};

export type PlanTemplate = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  experience_level: string;
  goal: string;
  days_per_week: number;
  session_length_minutes: number;
};