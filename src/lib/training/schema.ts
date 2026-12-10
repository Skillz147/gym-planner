/** Request schemas shared by the training API routes. */
import { z } from "zod";
import { EQUIPMENT_ACCESS, FOCUS_AREAS, INJURY_AREAS, SPLITS, type TrainingProfile } from "./types";

export const trainingProfileSchema = z.object({
  goal: z.enum(["general_fitness", "fat_loss", "muscle", "strength"]).nullable().optional(),
  experience_level: z.enum(["beginner", "intermediate", "advanced"]).nullable().optional(),
  days_per_week: z.number().int().min(1).max(7).nullable().optional(),
  session_length_minutes: z.number().int().min(15).max(180).nullable().optional(),
  training_location: z.enum(["gym", "home"]).nullable().optional(),
  equipment_access: z.enum(EQUIPMENT_ACCESS).nullable().optional(),
  equipment_tags: z.array(z.string().max(32)).max(40).optional(),
  injury_areas: z.array(z.enum(INJURY_AREAS)).max(8).optional(),
  injuries_text: z.string().max(300).nullable().optional(),
  focus_areas: z.array(z.enum(FOCUS_AREAS)).max(8).optional(),
  preferred_split: z.enum(SPLITS).nullable().optional(),
  training_days: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  units: z.enum(["metric", "imperial"]).optional(),
  sex: z.enum(["female", "male", "unspecified"]).nullable().optional(),
  age_years: z.number().int().min(10).max(100).nullable().optional(),
  weight_kg: z.number().min(25).max(300).nullable().optional(),
});

export function toTrainingProfile(p: z.infer<typeof trainingProfileSchema>): TrainingProfile {
  return {
    goal: p.goal ?? null,
    experience_level: p.experience_level ?? null,
    days_per_week: p.days_per_week ?? null,
    session_length_minutes: p.session_length_minutes ?? null,
    training_location: p.training_location ?? null,
    equipment_access: p.equipment_access ?? null,
    equipment_tags: p.equipment_tags,
    injury_areas: p.injury_areas ?? [],
    injuries_text: p.injuries_text ?? null,
    focus_areas: p.focus_areas ?? [],
    preferred_split: p.preferred_split ?? "auto",
    training_days: [...new Set(p.training_days ?? [])].sort(),
    units: p.units ?? "metric",
    sex: p.sex ?? null,
    age_years: p.age_years ?? null,
    weight_kg: p.weight_kg ?? null,
  };
}
