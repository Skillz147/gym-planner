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
    instructions: "Hold a light dumbbell at your chest. Sit between your hips; stand tall.",
  },
  {
    id: "ex-bodyweight-squat",
    slug: "bodyweight-squat",
    name: "Bodyweight Squat",
    muscle_groups: ["quads", "glutes"],
    equipment_tags: ["bodyweight"],
    difficulty: "beginner",
    instructions: "Feet about shoulder width. Sit back, knees track over toes.",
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
    id: "ex-incline-push-up",
    slug: "incline-push-up",
    name: "Incline Push-up",
    muscle_groups: ["chest", "triceps", "core"],
    equipment_tags: ["bodyweight"],
    difficulty: "beginner",
    instructions: "Hands on a bench or wall if floor push-ups are too hard.",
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
    id: "ex-glute-bridge",
    slug: "glute-bridge",
    name: "Glute Bridge",
    muscle_groups: ["glutes", "hamstrings"],
    equipment_tags: ["bodyweight"],
    difficulty: "beginner",
    instructions: "Lie on your back, drive through heels, squeeze glutes at the top.",
  },
  {
    id: "ex-db-rdl",
    slug: "dumbbell-rdl",
    name: "Dumbbell Romanian Deadlift",
    muscle_groups: ["hamstrings", "glutes", "back"],
    equipment_tags: ["dumbbell"],
    difficulty: "beginner",
    instructions: "Soft knees, push hips back, light dumbbells close to legs.",
  },
  {
    id: "ex-db-shoulder-press",
    slug: "dumbbell-shoulder-press",
    name: "Seated Dumbbell Shoulder Press",
    muscle_groups: ["shoulders", "triceps"],
    equipment_tags: ["dumbbell"],
    difficulty: "beginner",
    instructions: "Seated or standing with light DBs — ribs down, press overhead.",
  },
  {
    id: "ex-band-row",
    slug: "band-row",
    name: "Band / Towel Row",
    muscle_groups: ["back", "biceps"],
    equipment_tags: ["bodyweight", "dumbbell"],
    difficulty: "beginner",
    instructions: "Row with a band or by hinging and pulling light DBs to your hips.",
  },
  {
    id: "ex-step-back-lunge",
    slug: "reverse-lunge",
    name: "Reverse Lunge",
    muscle_groups: ["quads", "glutes"],
    equipment_tags: ["bodyweight", "dumbbell"],
    difficulty: "beginner",
    instructions: "Step back, front knee tracks over toes. Bodyweight first.",
  },
  {
    id: "ex-bird-dog",
    slug: "bird-dog",
    name: "Bird Dog",
    muscle_groups: ["core", "back"],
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
  {
    id: "ex-bench",
    slug: "bench-press",
    name: "Barbell Bench Press",
    muscle_groups: ["chest", "triceps", "shoulders"],
    equipment_tags: ["barbell", "bench"],
    difficulty: "intermediate",
  },
  {
    id: "ex-squat",
    slug: "barbell-squat",
    name: "Barbell Back Squat",
    muscle_groups: ["quads", "glutes", "core"],
    equipment_tags: ["barbell", "rack"],
    difficulty: "intermediate",
  },
  {
    id: "ex-barbell-row",
    slug: "barbell-row",
    name: "Barbell Row",
    muscle_groups: ["back", "biceps"],
    equipment_tags: ["barbell"],
    difficulty: "intermediate",
  },
];

export const SEED_TEMPLATES: SeedTemplate[] = [
  {
    slug: "beginner-3day-fullbody-ab",
    name: "Beginner Full Body",
    description:
      "Two easy full-body days beginners can recover from. Light loads, clear patterns, rest between sessions.",
    experience_level: "beginner",
    goal: "general_fitness",
    days_per_week: 3,
    session_length_minutes: 40,
    days: [
      {
        label: "Squat & push",
        focus: "Legs, chest, and easy core",
        exercises: [
          {
            exerciseSlug: "goblet-squat",
            sort_order: 1,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 90,
            notes: "Start light — leave 2–3 reps in reserve",
          },
          {
            exerciseSlug: "incline-push-up",
            sort_order: 2,
            target_sets: 3,
            reps_min: 6,
            reps_max: 12,
            rest_seconds: 60,
            notes: "Use a bench/wall if needed",
          },
          {
            exerciseSlug: "dumbbell-row",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 75,
          },
          {
            exerciseSlug: "plank",
            sort_order: 4,
            target_sets: 3,
            reps_min: 20,
            reps_max: 40,
            rest_seconds: 45,
            notes: "Seconds per set",
          },
        ],
      },
      {
        label: "Hinge & pull",
        focus: "Hips, shoulders, and balance",
        exercises: [
          {
            exerciseSlug: "glute-bridge",
            sort_order: 1,
            target_sets: 3,
            reps_min: 10,
            reps_max: 15,
            rest_seconds: 60,
            notes: "Learn the hinge before loaded RDLs",
          },
          {
            exerciseSlug: "dumbbell-shoulder-press",
            sort_order: 2,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 75,
            notes: "Very light dumbbells",
          },
          {
            exerciseSlug: "band-row",
            sort_order: 3,
            target_sets: 3,
            reps_min: 10,
            reps_max: 15,
            rest_seconds: 60,
          },
          {
            exerciseSlug: "reverse-lunge",
            sort_order: 4,
            target_sets: 2,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 60,
            notes: "Each leg — bodyweight first",
          },
        ],
      },
    ],
  },
  {
    slug: "beginner-home-3day",
    name: "Beginner Home Bodyweight+",
    description: "Minimal equipment full-body for home beginners.",
    experience_level: "beginner",
    goal: "general_fitness",
    days_per_week: 3,
    session_length_minutes: 35,
    days: [
      {
        label: "Legs & push",
        focus: "Squat pattern and pressing",
        exercises: [
          {
            exerciseSlug: "bodyweight-squat",
            sort_order: 1,
            target_sets: 3,
            reps_min: 10,
            reps_max: 15,
            rest_seconds: 60,
          },
          {
            exerciseSlug: "incline-push-up",
            sort_order: 2,
            target_sets: 3,
            reps_min: 6,
            reps_max: 12,
            rest_seconds: 60,
          },
          {
            exerciseSlug: "bird-dog",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 45,
            notes: "Each side",
          },
          {
            exerciseSlug: "plank",
            sort_order: 4,
            target_sets: 3,
            reps_min: 20,
            reps_max: 35,
            rest_seconds: 45,
            notes: "Seconds",
          },
        ],
      },
      {
        label: "Hips & pull",
        focus: "Posterior chain and rowing",
        exercises: [
          {
            exerciseSlug: "glute-bridge",
            sort_order: 1,
            target_sets: 3,
            reps_min: 12,
            reps_max: 15,
            rest_seconds: 60,
          },
          {
            exerciseSlug: "band-row",
            sort_order: 2,
            target_sets: 3,
            reps_min: 10,
            reps_max: 15,
            rest_seconds: 60,
          },
          {
            exerciseSlug: "reverse-lunge",
            sort_order: 3,
            target_sets: 2,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 60,
            notes: "Each leg",
          },
          {
            exerciseSlug: "bird-dog",
            sort_order: 4,
            target_sets: 2,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 45,
          },
        ],
      },
    ],
  },
  {
    slug: "intermediate-4day-upper-lower",
    name: "Intermediate Upper/Lower",
    description: "Four-day upper/lower with more loading.",
    experience_level: "intermediate",
    goal: "muscle",
    days_per_week: 4,
    session_length_minutes: 55,
    days: [
      {
        label: "Upper A",
        focus: "Horizontal push & pull",
        exercises: [
          {
            exerciseSlug: "bench-press",
            sort_order: 1,
            target_sets: 4,
            reps_min: 6,
            reps_max: 10,
            rest_seconds: 120,
          },
          {
            exerciseSlug: "barbell-row",
            sort_order: 2,
            target_sets: 4,
            reps_min: 6,
            reps_max: 10,
            rest_seconds: 90,
          },
          {
            exerciseSlug: "dumbbell-shoulder-press",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 75,
          },
          {
            exerciseSlug: "plank",
            sort_order: 4,
            target_sets: 3,
            reps_min: 30,
            reps_max: 45,
            rest_seconds: 45,
          },
        ],
      },
      {
        label: "Lower A",
        focus: "Squat emphasis",
        exercises: [
          {
            exerciseSlug: "barbell-squat",
            sort_order: 1,
            target_sets: 4,
            reps_min: 5,
            reps_max: 8,
            rest_seconds: 150,
          },
          {
            exerciseSlug: "romanian-deadlift",
            sort_order: 2,
            target_sets: 3,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 120,
          },
          {
            exerciseSlug: "reverse-lunge",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 75,
          },
          {
            exerciseSlug: "glute-bridge",
            sort_order: 4,
            target_sets: 3,
            reps_min: 10,
            reps_max: 15,
            rest_seconds: 60,
          },
        ],
      },
      {
        label: "Upper B",
        focus: "Vertical push & pull",
        exercises: [
          {
            exerciseSlug: "overhead-press",
            sort_order: 1,
            target_sets: 4,
            reps_min: 5,
            reps_max: 8,
            rest_seconds: 120,
          },
          {
            exerciseSlug: "lat-pulldown",
            sort_order: 2,
            target_sets: 4,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 90,
          },
          {
            exerciseSlug: "dumbbell-row",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 75,
          },
          {
            exerciseSlug: "incline-push-up",
            sort_order: 4,
            target_sets: 2,
            reps_min: 8,
            reps_max: 15,
            rest_seconds: 60,
          },
        ],
      },
      {
        label: "Lower B",
        focus: "Hinge emphasis",
        exercises: [
          {
            exerciseSlug: "romanian-deadlift",
            sort_order: 1,
            target_sets: 4,
            reps_min: 6,
            reps_max: 10,
            rest_seconds: 150,
          },
          {
            exerciseSlug: "goblet-squat",
            sort_order: 2,
            target_sets: 3,
            reps_min: 8,
            reps_max: 12,
            rest_seconds: 90,
          },
          {
            exerciseSlug: "dumbbell-lunge",
            sort_order: 3,
            target_sets: 3,
            reps_min: 8,
            reps_max: 10,
            rest_seconds: 75,
          },
          {
            exerciseSlug: "plank",
            sort_order: 4,
            target_sets: 3,
            reps_min: 30,
            reps_max: 45,
            rest_seconds: 45,
          },
        ],
      },
    ],
  },
];
