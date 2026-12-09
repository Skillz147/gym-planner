/** Guest-mode library mirror of supabase seed (not hardcoded in UI components). */

export type SeedExercise = {
  id: string;
  slug: string;
  name: string;
  muscle_groups: string[];
  equipment_tags: string[];
  difficulty: string;
  instructions?: string;
};

export type SeedTemplateDayExercise = {
  exerciseSlug: string;
  sort_order: number;
  target_sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  notes?: string;
};

export type SeedTemplate = {
  slug: string;
  name: string;
  description: string;
  experience_level: string;
  goal: string;
  days_per_week: number;
  session_length_minutes: number;
  days: { label: string; focus: string; exercises: SeedTemplateDayExercise[] }[];
};

export const SEED_EXERCISES: SeedExercise[] = [
  {
    id: "ex-goblet-squat",
    slug: "goblet-squat",
    name: "Goblet Squat",
    muscle_groups: ["quads", "glutes"],
    equipment_tags: ["dumbbell", "kettlebell"],
    difficulty: "beginner",
  },
  {
    id: "ex-push-up",
    slug: "push-up",
    name: "Push-up",
    muscle_groups: ["chest", "triceps", "core"],
    equipment_tags: ["bodyweight"],
    difficulty: "beginner",
  },
  {
    id: "ex-dumbbell-row",
    slug: "dumbbell-row",
    name: "Single-Arm Dumbbell Row",
    muscle_groups: ["back", "biceps"],
    equipment_tags: ["dumbbell", "bench"],
    difficulty: "beginner",
  },
  {
    id: "ex-plank",
    slug: "plank",
    name: "Plank",
    muscle_groups: ["core"],
    equipment_tags: ["bodyweight"],
    difficulty: "beginner",
  },
  {
    id: "ex-rdl",
    slug: "romanian-deadlift",
    name: "Romanian Deadlift",
    muscle_groups: ["hamstrings", "glutes", "back"],
    equipment_tags: ["barbell", "dumbbell"],
    difficulty: "intermediate",
  },
  {
    id: "ex-ohp",
    slug: "overhead-press",
    name: "Overhead Press",
    muscle_groups: ["shoulders", "triceps"],
    equipment_tags: ["barbell", "dumbbell"],
    difficulty: "intermediate",
  },
  {
    id: "ex-lat-pulldown",
    slug: "lat-pulldown",
    name: "Lat Pulldown",
    muscle_groups: ["back", "biceps"],
    equipment_tags: ["cable_machine"],
    difficulty: "beginner",
  },
  {
    id: "ex-lunge",
    slug: "dumbbell-lunge",
    name: "Walking Lunge",
    muscle_groups: ["quads", "glutes"],
    equipment_tags: ["dumbbell", "bodyweight"],
    difficulty: "beginner",
  },
];

export const SEED_TEMPLATES: SeedTemplate[] = [
  {
    slug: "beginner-3day-fullbody-ab",
    name: "Beginner 3-Day Full Body (A/B)",
    description:
      "Alternate two full-body days with progressive overload. Rest at least one day between sessions.",
    experience_level: "beginner",
    goal: "general_fitness",
    days_per_week: 3,
    session_length_minutes: 45,
    days: [
      {
        label: "Workout A",
        focus: "Full body — squat pattern & push",
        exercises: [
          { exerciseSlug: "goblet-squat", sort_order: 1, target_sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 },
          { exerciseSlug: "push-up", sort_order: 2, target_sets: 3, reps_min: 6, reps_max: 12, rest_seconds: 60 },
          { exerciseSlug: "dumbbell-row", sort_order: 3, target_sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 },
          { exerciseSlug: "plank", sort_order: 4, target_sets: 3, reps_min: 30, reps_max: 45, rest_seconds: 45 },
        ],
      },
      {
        label: "Workout B",
        focus: "Full body — hinge & pull",
        exercises: [
          { exerciseSlug: "romanian-deadlift", sort_order: 1, target_sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 120 },
          { exerciseSlug: "overhead-press", sort_order: 2, target_sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 90 },
          { exerciseSlug: "lat-pulldown", sort_order: 3, target_sets: 3, reps_min: 10, reps_max: 12, rest_seconds: 90 },
          { exerciseSlug: "dumbbell-lunge", sort_order: 4, target_sets: 2, reps_min: 10, reps_max: 12, rest_seconds: 60 },
        ],
      },
    ],
  },
];