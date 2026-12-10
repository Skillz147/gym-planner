/**
 * Calorie + macro targets. Evidence notes and full citations: docs/nutrition.md
 *
 * - Resting energy: Mifflin-St Jeor (Mifflin et al., Am J Clin Nutr 1990).
 * - Activity multipliers: standard 1.2 / 1.375 / 1.55 / 1.725 bands.
 * - Fat loss: ~20% deficit, capped at 500 kcal → ~0.5–1% body weight per week
 *   (Helms et al., JISSN 2014). Never below max(BMR, 1200 F / 1500 M).
 * - Muscle gain: modest ~10% surplus (Iraki et al., Sports 2019; Slater et al.,
 *   Front Nutr 2019 suggest ~350–480 kcal/day at most).
 * - Protein: 1.6–2.2 g/kg (Morton et al., BJSM 2018; ISSN, Jäger et al. 2017);
 *   higher end in a deficit to protect muscle.
 * - Fat: ~25–30% of energy, never under 0.6 g/kg. Carbs fill the rest.
 * - Fibre: 14 g per 1000 kcal (Dietary Guidelines for Americans).
 * - Water: ~35 ml/kg plus ~0.5 L per training hour, floor at EFSA 2.0 L (F) /
 *   2.5 L (M) total water.
 */
import type { NutritionProfile, NutritionTargets } from "./types";

const DEFAULTS = { weight_kg: 70, height_cm: 170, age_years: 30 };

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

function round(n: number, to = 1) {
  return Math.round(n / to) * to;
}

export function activityFactor(daysPerWeek: number | null | undefined): number {
  const d = daysPerWeek ?? 3;
  if (d <= 0) return 1.2;
  if (d <= 3) return 1.375;
  if (d <= 5) return 1.55;
  return 1.725;
}

export function mifflinStJeor(input: {
  weight_kg: number;
  height_cm: number;
  age_years: number;
  sex: NutritionProfile["sex"];
}): number {
  const base = 10 * input.weight_kg + 6.25 * input.height_cm - 5 * input.age_years;
  if (input.sex === "male") return base + 5;
  if (input.sex === "female") return base - 161;
  // Unspecified → midpoint of the two constants.
  return base - 78;
}

export function computeNutritionTargets(profile: NutritionProfile): NutritionTargets {
  const personalised = Boolean(
    profile.weight_kg && profile.height_cm && profile.age_years,
  );
  const weight = clamp(profile.weight_kg ?? DEFAULTS.weight_kg, 35, 250);
  const height = clamp(profile.height_cm ?? DEFAULTS.height_cm, 120, 230);
  const age = clamp(profile.age_years ?? DEFAULTS.age_years, 14, 90);
  const sex = profile.sex ?? "unspecified";

  const bmr = mifflinStJeor({ weight_kg: weight, height_cm: height, age_years: age, sex });
  const af = activityFactor(profile.days_per_week);
  const tdee = bmr * af;

  let adjustment = 0;
  switch (profile.goal) {
    case "fat_loss":
      adjustment = -Math.min(500, tdee * 0.2);
      break;
    case "muscle":
      adjustment = Math.min(400, tdee * 0.1);
      break;
    case "strength":
      adjustment = Math.min(250, tdee * 0.05);
      break;
    default:
      adjustment = 0;
  }

  const floor = Math.max(bmr, sex === "female" ? 1200 : sex === "male" ? 1500 : 1350);
  let kcal = Math.max(floor, tdee + adjustment);
  kcal = round(kcal, 10);

  // Protein on a reference weight for higher BMI (BMI 27 cap) so targets stay realistic.
  const bmi = weight / (height / 100) ** 2;
  const refWeight = bmi > 30 ? 27 * (height / 100) ** 2 : weight;
  const perKg =
    profile.goal === "fat_loss"
      ? profile.experience_level === "beginner" || !profile.experience_level
        ? 1.8
        : 2.0
      : profile.goal === "muscle" || profile.goal === "strength"
        ? 1.8
        : 1.6;
  const protein = round(refWeight * perKg, 5);

  const fatPct = profile.goal === "fat_loss" ? 0.27 : 0.28;
  const fat = round(Math.max(0.6 * weight, (kcal * fatPct) / 9), 5);
  const carbs = round(Math.max(80, (kcal - protein * 4 - fat * 9) / 4), 5);
  // Re-sum so the headline calories match the macros shown.
  const macroKcal = round(protein * 4 + carbs * 4 + fat * 9, 10);

  // Training-day fluid: ~35 ml/kg + ~0.5 L per hour of training.
  const sessionHours = (profile.session_length_minutes ?? 45) / 60;
  const waterFloor = sex === "female" ? 2.0 : sex === "male" ? 2.5 : 2.2;
  const water = Math.max(waterFloor, weight * 0.035 + sessionHours * 0.5);

  return {
    kcal: macroKcal,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    bmr: round(bmr, 10),
    tdee: round(tdee, 10),
    activity_factor: af,
    fiber_g: round((macroKcal / 1000) * 14, 1),
    water_l: Math.round(water * 10) / 10,
    protein_per_kg: perKg,
    adjustment_kcal: round(adjustment, 10),
    personalised,
  };
}
