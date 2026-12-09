import type { GuestProfile } from "@/lib/guest/types";
import type { BiologicalSex, Units } from "@/types/database";

const LB_PER_KG = 2.2046226218;
const IN_PER_CM = 0.3937007874;

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb / LB_PER_KG;
}

export function cmToInches(cm: number): number {
  return cm * IN_PER_CM;
}

export function inchesToCm(inches: number): number {
  return inches / IN_PER_CM;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const total = Math.round(cmToInches(cm));
  return { feet: Math.floor(total / 12), inches: total % 12 };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return inchesToCm(feet * 12 + inches);
}

export function clampHeightCm(cm: number | null): number | null {
  if (cm == null || Number.isNaN(cm)) return null;
  const n = Math.round(cm * 10) / 10;
  if (n < 90 || n > 250) return null;
  return n;
}

export function clampWeightKg(kg: number | null): number | null {
  if (kg == null || Number.isNaN(kg)) return null;
  const n = Math.round(kg * 10) / 10;
  if (n < 30 || n > 400) return null;
  return n;
}

export function clampAge(years: number | null): number | null {
  if (years == null || Number.isNaN(years)) return null;
  const n = Math.round(years);
  if (n < 13 || n > 100) return null;
  return n;
}

export function formatHeight(cm: number | null, units: Units): string {
  if (cm == null) return "—";
  if (units === "imperial") {
    const { feet, inches } = cmToFeetInches(cm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(cm)} cm`;
}

export function formatWeight(kg: number | null, units: Units): string {
  if (kg == null) return "—";
  if (units === "imperial") return `${Math.round(kgToLb(kg))} lb`;
  return `${Math.round(kg * 10) / 10} kg`;
}

export const SEX_OPTIONS: { value: BiologicalSex; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "unspecified", label: "Prefer not to say" },
];

/** Compact block Buddy can use when arranging workouts. */
export function formatBodyMetricsForBuddy(profile: GuestProfile): string {
  const bmi =
    profile.height_cm && profile.weight_kg
      ? profile.weight_kg / (profile.height_cm / 100) ** 2
      : null;

  return JSON.stringify(
    {
      height_cm: profile.height_cm,
      weight_kg: profile.weight_kg,
      age_years: profile.age_years,
      sex: profile.sex,
      units: profile.units,
      display: {
        height: formatHeight(profile.height_cm, profile.units),
        weight: formatWeight(profile.weight_kg, profile.units),
      },
      bmi_approx: bmi ? Math.round(bmi * 10) / 10 : null,
      coaching_use:
        "Use height/weight/age/sex as soft programming signals (starting loads, conditioning volume, recovery expectations). Never shame body metrics. Prefer injuries_limitations over BMI. Ask before assuming goals from body size.",
    },
    null,
    2,
  );
}
