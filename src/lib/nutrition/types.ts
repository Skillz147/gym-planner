import type { BiologicalSex, ExperienceLevel, Goal } from "@/types/database";

/** Diet filters the athlete can toggle on the diet sheet. */
export const DIET_PREFERENCES = [
  "vegetarian",
  "no_pork",
  "no_dairy",
  "budget",
] as const;
export type DietPreference = (typeof DIET_PREFERENCES)[number];

export const DIET_PREFERENCE_LABELS: Record<DietPreference, string> = {
  vegetarian: "Vegetarian",
  no_pork: "No pork",
  no_dairy: "No dairy",
  budget: "Budget-friendly",
};

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export const MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

export const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Profile slice nutrition needs (all optional — sensible defaults fill gaps). */
export type NutritionProfile = {
  goal: Goal | null;
  experience_level?: ExperienceLevel | null;
  days_per_week: number | null;
  session_length_minutes?: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  age_years: number | null;
  sex: BiologicalSex | null;
  country_code: string | null;
};

export type Macros = {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type NutritionTargets = Macros & {
  /** Resting energy (Mifflin-St Jeor). */
  bmr: number;
  /** Maintenance estimate (BMR × activity). */
  tdee: number;
  activity_factor: number;
  fiber_g: number;
  water_l: number;
  /** Protein grams per kg body weight used for the target. */
  protein_per_kg: number;
  /** Daily calorie change vs maintenance (negative = deficit). */
  adjustment_kcal: number;
  /** True when height/weight/age were all supplied (otherwise defaults filled in). */
  personalised: boolean;
};

export type FoodRole = "protein" | "carb" | "veg" | "fat" | "fruit" | "dish" | "drink";

export type Region =
  | "west_africa"
  | "east_africa"
  | "southern_africa"
  | "south_asia"
  | "southeast_asia"
  | "mena"
  | "global";

export type Food = {
  id: string;
  name: string;
  /** Portion for qty = 1, e.g. { amount: 1, unit: "cup", grams: 160 }. */
  portion: { amount: number; unit: string; unitPlural?: string; grams: number };
  /** Macros for one portion. */
  kcal: number;
  p: number;
  c: number;
  f: number;
  role: FoodRole;
  regions: Region[];
  slots: MealSlot[];
  /** Smallest sensible quantity step (1 for eggs/wraps, 0.5 otherwise). */
  step: number;
  max: number;
  /** Smallest sensible quantity (defaults to step). */
  min?: number;
  meat?: boolean;
  fish?: boolean;
  pork?: boolean;
  egg?: boolean;
  dairy?: boolean;
  budget?: boolean;
};

export type PlanItem = {
  food_id: string;
  qty: number;
};

export type PlannedMeal = {
  slot: MealSlot;
  name: string;
  items: PlanItem[];
  note?: string;
};

export type PlannedDay = {
  label: string;
  training: boolean;
  meals: PlannedMeal[];
};

export type ResolvedMeal = {
  slot: MealSlot;
  name: string;
  items: string[];
  note?: string;
  macros: Macros;
};

export type ResolvedDay = {
  label: string;
  training: boolean;
  meals: ResolvedMeal[];
  totals: Macros;
};

export type ResolvedPlan = {
  source: "ai" | "curated";
  title: string;
  goalNote: string;
  targets: NutritionTargets;
  days: ResolvedDay[];
  tips: string[];
  shoppingNotes: string[];
  preferences: DietPreference[];
};
