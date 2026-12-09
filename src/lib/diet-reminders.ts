import { addDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { localDateKey } from "@/lib/check-in";
import type { GuestDietPlan } from "@/lib/guest/types";
import { localDateTimeToUtc } from "@/lib/timezone";

export type MealReminderSlot = {
  id: string;
  fireAt: string;
  title: string;
  body: string;
  url: string;
  kind: "meal_breakfast" | "meal_lunch" | "meal_dinner" | "meal_snack";
};

const MEAL_HOURS: Record<
  MealReminderSlot["kind"],
  { hour: number; minute: number; label: string }
> = {
  meal_breakfast: { hour: 7, minute: 30, label: "Breakfast" },
  meal_lunch: { hour: 13, minute: 0, label: "Lunch" },
  meal_dinner: { hour: 19, minute: 0, label: "Dinner" },
  meal_snack: { hour: 16, minute: 0, label: "Snack" },
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function mealKindFromName(
  name: string,
): MealReminderSlot["kind"] | null {
  const n = name.trim().toLowerCase();
  if (n.startsWith("breakfast")) return "meal_breakfast";
  if (n.startsWith("lunch")) return "meal_lunch";
  if (n.startsWith("dinner")) return "meal_dinner";
  if (n.startsWith("snack")) return "meal_snack";
  return null;
}

function dayLabelForLocalDate(timezone: string, dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  // noon UTC-ish via localDateTimeToUtc then zoned weekday
  const utc = localDateTimeToUtc(dateKey, "12:00", timezone);
  const zoned = toZonedTime(utc, timezone);
  return WEEKDAY_NAMES[zoned.getDay()] ?? `Day ${d}`;
}

function findPlanDay(diet: GuestDietPlan, weekdayLabel: string) {
  const exact = diet.days.find(
    (d) => d.label.toLowerCase() === weekdayLabel.toLowerCase(),
  );
  if (exact) return exact;
  // Fallback: rotate by weekday index if labels are Day 1…
  const idx = WEEKDAY_NAMES.findIndex(
    (w) => w.toLowerCase() === weekdayLabel.toLowerCase(),
  );
  if (idx >= 0 && diet.days.length) {
    return diet.days[idx % diet.days.length]!;
  }
  return diet.days[0] ?? null;
}

/** Build on-device meal pushes for the next `horizonDays` from the weekly diet. */
export function buildMealReminderSlots(input: {
  dietPlan: GuestDietPlan | null;
  timezone: string;
  trainerName?: string | null;
  horizonDays?: number;
  now?: Date;
}): MealReminderSlot[] {
  const diet = input.dietPlan;
  if (!diet?.days?.length) return [];

  const now = input.now ?? new Date();
  const horizon = Math.min(7, Math.max(1, input.horizonDays ?? 3));
  const coach = input.trainerName?.trim() || "Buddy";
  const slots: MealReminderSlot[] = [];

  for (let offset = 0; offset < horizon; offset++) {
    const at = addDays(now, offset);
    const dateKey = localDateKey(input.timezone, at);
    const weekday = dayLabelForLocalDate(input.timezone, dateKey);
    const day = findPlanDay(diet, weekday);
    if (!day) continue;

    for (const meal of day.meals) {
      const kind = mealKindFromName(meal.name);
      if (!kind) continue;
      const clock = MEAL_HOURS[kind];
      const fireAt = localDateTimeToUtc(
        dateKey,
        `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`,
        input.timezone,
      );
      if (fireAt.getTime() <= now.getTime() - 60_000) continue;

      const items = meal.items.join(", ");
      slots.push({
        id: `meal-${kind}-${dateKey}`,
        fireAt: fireAt.toISOString(),
        title: `${coach}: time for ${clock.label.toLowerCase()}`,
        body: items
          ? `${clock.label}: ${items}`
          : `${clock.label} time — stick to today’s plan.`,
        url: "/",
        kind,
      });
    }
  }

  return slots;
}

/** Generic meal hours when no saved diet (server / fallback). */
export function buildGenericMealReminderSlots(input: {
  timezone: string;
  trainerName?: string | null;
  foodHint?: string | null;
  horizonDays?: number;
  now?: Date;
}): MealReminderSlot[] {
  const now = input.now ?? new Date();
  const horizon = Math.min(3, Math.max(1, input.horizonDays ?? 2));
  const coach = input.trainerName?.trim() || "Buddy";
  const hint =
    input.foodHint?.split("—")[0]?.replace(/^Local staples:\s*/i, "").trim() ||
    "local staples";
  const slots: MealReminderSlot[] = [];

  for (let offset = 0; offset < horizon; offset++) {
    const at = addDays(now, offset);
    const dateKey = localDateKey(input.timezone, at);
    for (const kind of Object.keys(MEAL_HOURS) as MealReminderSlot["kind"][]) {
      const clock = MEAL_HOURS[kind];
      const fireAt = localDateTimeToUtc(
        dateKey,
        `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`,
        input.timezone,
      );
      if (fireAt.getTime() <= now.getTime() - 60_000) continue;
      slots.push({
        id: `meal-${kind}-${dateKey}`,
        fireAt: fireAt.toISOString(),
        title: `${coach}: time for ${clock.label.toLowerCase()}`,
        body: `${clock.label} — eat from what you can buy locally (${hint}).`,
        url: "/",
        kind,
      });
    }
  }
  return slots;
}
