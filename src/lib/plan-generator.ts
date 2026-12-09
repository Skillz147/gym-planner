import type { Goal, ExperienceLevel, Profile } from "@/types/database";

export type OnboardingAnswers = Pick<
  Profile,
  | "experience_level"
  | "goal"
  | "days_per_week"
  | "session_length_minutes"
  | "preferred_training_times"
  | "injuries_limitations"
  | "training_location"
  | "units"
>;

/** Pick best matching template slug from DB / seed results. */
export function selectTemplateSlug(
  answers: OnboardingAnswers,
  availableSlugs: string[],
): string {
  const level = answers.experience_level ?? "beginner";
  const goal = answers.goal ?? "general_fitness";
  const days = answers.days_per_week ?? 3;
  const location = answers.training_location ?? "gym";

  const priority: string[] = [];

  if (level === "beginner") {
    if (location === "home") priority.push("beginner-home-3day");
    priority.push("beginner-3day-fullbody-ab", "beginner-home-3day");
  }

  if (level !== "beginner" && goal === "strength" && days <= 3) {
    priority.push("strength-3day-531-lite");
  }
  if (
    (level === "intermediate" || level === "advanced") &&
    days >= 4 &&
    (goal === "muscle" || goal === "fat_loss" || goal === "general_fitness")
  ) {
    priority.push("intermediate-4day-upper-lower");
  }
  if (level !== "beginner") {
    priority.push("intermediate-4day-upper-lower", "strength-3day-531-lite");
  }

  // Safe fallbacks — never jump a beginner into intermediate work
  if (level === "beginner") {
    priority.push("beginner-3day-fullbody-ab", "beginner-home-3day");
  } else {
    priority.push(
      "intermediate-4day-upper-lower",
      "beginner-3day-fullbody-ab",
      "beginner-home-3day",
    );
  }

  for (const slug of priority) {
    if (availableSlugs.includes(slug)) return slug;
  }
  return availableSlugs[0] ?? "beginner-3day-fullbody-ab";
}

export function filterExercisesByEquipment<
  T extends { equipment_tags: string[]; slug: string },
>(exercises: T[], availableTags: Set<string>, location: "gym" | "home"): T[] {
  const base = location === "home" ? new Set([...availableTags, "bodyweight", "dumbbell"]) : availableTags;
  return exercises.filter((ex) =>
    ex.equipment_tags.length === 0 ||
    ex.equipment_tags.every((tag) => base.has(tag) || tag === "bodyweight"),
  );
}

export const SUBSTITUTIONS: Record<string, string[]> = {
  "barbell-squat": ["goblet-squat", "leg-press"],
  "bench-press": ["push-up", "dumbbell-row"],
  "pull-up": ["lat-pulldown", "barbell-row"],
  "conventional-deadlift": ["romanian-deadlift"],
};

export function progressionSuggestion(params: {
  lastWeightKg: number | null;
  lastReps: number;
  repsMax: number;
  repsMin: number;
}): { weightKg: number; note: string } {
  const { lastWeightKg, lastReps, repsMax, repsMin } = params;
  const w = lastWeightKg ?? 0;
  if (lastReps >= repsMax) {
    return {
      weightKg: Math.round((w + 2.5) * 10) / 10,
      note: "You hit the top of the rep range — add a small load next set.",
    };
  }
  if (lastReps < repsMin) {
    return {
      weightKg: w,
      note: "Stay at this weight and aim for more reps with good form.",
    };
  }
  return { weightKg: w, note: "Add reps within range before increasing weight." };
}

export function experienceLabel(level: ExperienceLevel): string {
  const map: Record<ExperienceLevel, string> = {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
  };
  return map[level];
}

export function goalLabel(goal: Goal): string {
  const map: Record<Goal, string> = {
    general_fitness: "General fitness",
    fat_loss: "Fat loss",
    muscle: "Muscle building",
    strength: "Strength",
  };
  return map[goal];
}