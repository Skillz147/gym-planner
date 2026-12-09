import { countryLabel } from "@/lib/countries";
import { goalLabel } from "@/lib/plan-generator";
import type { Goal } from "@/types/database";

type MealTemplate = { name: string; items: string[]; notes?: string };
type DayTemplate = { label: string; meals: MealTemplate[] };

type CountryFoodKit = {
  shopping: string[];
  week: DayTemplate[];
};

const DAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function rotate<T>(items: T[], offset: number): T[] {
  if (!items.length) return items;
  const i = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(i), ...items.slice(0, i)];
}

function buildWeek(
  breakfasts: MealTemplate[],
  lunches: MealTemplate[],
  dinners: MealTemplate[],
  snacks: MealTemplate[],
): DayTemplate[] {
  return DAY_LABELS.map((label, i) => ({
    label,
    meals: [
      rotate(breakfasts, i)[0]!,
      rotate(lunches, i)[0]!,
      rotate(dinners, i)[0]!,
      rotate(snacks, i)[0]!,
    ],
  }));
}

const KITS: Record<string, CountryFoodKit> = {
  NG: {
    shopping: [
      "Eggs",
      "Beans",
      "Rice",
      "Yam",
      "Plantain",
      "Garri",
      "Fresh fish",
      "Chicken",
      "Egusi / okra",
      "Bread",
      "Vegetables",
      "Palm oil / groundnut oil",
      "Pepper & tomatoes",
    ],
    week: buildWeek(
      [
        { name: "Breakfast", items: ["Bread", "Eggs", "Tea"] },
        { name: "Breakfast", items: ["Pap / ogi", "Akara", "Milk"] },
        { name: "Breakfast", items: ["Boiled yam", "Egg sauce"] },
        { name: "Breakfast", items: ["Moi moi", "Pap"] },
        { name: "Breakfast", items: ["Oatmeal", "Banana", "Eggs"] },
        { name: "Breakfast", items: ["Beans", "Plantain"] },
        { name: "Breakfast", items: ["Bread", "Sardine", "Tea"] },
      ],
      [
        { name: "Lunch", items: ["Jollof rice", "Grilled chicken", "Salad"] },
        { name: "Lunch", items: ["Beans", "Plantain", "Fish"] },
        { name: "Lunch", items: ["Pounded yam", "Egusi soup", "Fish"] },
        { name: "Lunch", items: ["Rice", "Okra soup", "Beef"] },
        { name: "Lunch", items: ["Eba / garri", "Vegetable soup", "Fish"] },
        { name: "Lunch", items: ["Ofada rice", "Sauce", "Egg"] },
        { name: "Lunch", items: ["Yam porridge", "Fish"] },
      ],
      [
        { name: "Dinner", items: ["Boiled plantain", "Egg stew", "Vegetables"] },
        { name: "Dinner", items: ["Rice", "Beans", "Stew"] },
        { name: "Dinner", items: ["Fish pepper soup", "Small yam"] },
        { name: "Dinner", items: ["Chicken", "Vegetables", "Small rice"] },
        { name: "Dinner", items: ["Beans porridge", "Plantain"] },
        { name: "Dinner", items: ["Suya (moderate)", "Cucumber", "Onion"] },
        { name: "Dinner", items: ["Okra soup", "Garri", "Fish"] },
      ],
      [
        { name: "Snack", items: ["Groundnuts", "Banana"] },
        { name: "Snack", items: ["Boiled corn", "Coconut"] },
        { name: "Snack", items: ["Yoghurt", "Roasted plantain"] },
        { name: "Snack", items: ["Eggs", "Fruit"] },
        { name: "Snack", items: ["Tiger nut drink", "Dates"] },
        { name: "Snack", items: ["Groundnuts", "Orange"] },
        { name: "Snack", items: ["Milk", "Banana"] },
      ],
    ),
  },
  GH: {
    shopping: [
      "Eggs",
      "Beans",
      "Rice",
      "Plantain",
      "Banku / kenkey",
      "Fish",
      "Chicken",
      "Groundnut paste",
      "Vegetables",
      "Waakye ingredients",
    ],
    week: buildWeek(
      [
        { name: "Breakfast", items: ["Hausa koko", "Koose"] },
        { name: "Breakfast", items: ["Eggs", "Bread", "Tea"] },
        { name: "Breakfast", items: ["Tom brown", "Milk", "Egg"] },
        { name: "Breakfast", items: ["Waakye leftover", "Egg"] },
        { name: "Breakfast", items: ["Oats", "Banana", "Eggs"] },
        { name: "Breakfast", items: ["Plantain", "Eggs"] },
        { name: "Breakfast", items: ["Bread", "Sardine", "Tea"] },
      ],
      [
        { name: "Lunch", items: ["Jollof rice", "Chicken", "Salad"] },
        { name: "Lunch", items: ["Banku", "Okro stew", "Fish"] },
        { name: "Lunch", items: ["Waakye", "Stew", "Egg"] },
        { name: "Lunch", items: ["Fufu", "Light soup", "Chicken"] },
        { name: "Lunch", items: ["Rice", "Groundnut soup", "Fish"] },
        { name: "Lunch", items: ["Kenkey", "Fish", "Pepper"] },
        { name: "Lunch", items: ["Beans", "Plantain", "Fish"] },
      ],
      [
        { name: "Dinner", items: ["Grilled fish", "Vegetables", "Small banku"] },
        { name: "Dinner", items: ["Chicken", "Rice", "Salad"] },
        { name: "Dinner", items: ["Beans", "Plantain"] },
        { name: "Dinner", items: ["Egg stew", "Yam"] },
        { name: "Dinner", items: ["Fish light soup", "Small fufu"] },
        { name: "Dinner", items: ["Vegetables", "Chicken", "Rice"] },
        { name: "Dinner", items: ["Okro stew", "Banku", "Fish"] },
      ],
      [
        { name: "Snack", items: ["Roasted plantain", "Groundnuts"] },
        { name: "Snack", items: ["Banana", "Yoghurt"] },
        { name: "Snack", items: ["Boiled eggs", "Fruit"] },
        { name: "Snack", items: ["Groundnuts", "Orange"] },
        { name: "Snack", items: ["Milk", "Banana"] },
        { name: "Snack", items: ["Kelewele (small)", "Water"] },
        { name: "Snack", items: ["Fruit", "Nuts"] },
      ],
    ),
  },
  KE: {
    shopping: [
      "Ugali flour",
      "Sukuma wiki",
      "Beans",
      "Eggs",
      "Rice",
      "Chapati flour",
      "Chicken / beef",
      "Milk",
      "Vegetables",
    ],
    week: buildWeek(
      [
        { name: "Breakfast", items: ["Eggs", "Bread", "Tea"] },
        { name: "Breakfast", items: ["Uji", "Milk", "Banana"] },
        { name: "Breakfast", items: ["Chapati", "Beans"] },
        { name: "Breakfast", items: ["Oats", "Milk", "Egg"] },
        { name: "Breakfast", items: ["Eggs", "Sukuma wiki", "Chapati"] },
        { name: "Breakfast", items: ["Bread", "Peanut butter", "Banana"] },
        { name: "Breakfast", items: ["Uji", "Eggs"] },
      ],
      [
        { name: "Lunch", items: ["Ugali", "Sukuma wiki", "Beef"] },
        { name: "Lunch", items: ["Rice", "Beans", "Cabbage"] },
        { name: "Lunch", items: ["Chapati", "Chicken stew"] },
        { name: "Lunch", items: ["Ugali", "Fish", "Greens"] },
        { name: "Lunch", items: ["Githeri", "Avocado"] },
        { name: "Lunch", items: ["Rice", "Nyama choma (moderate)", "Kachumbari"] },
        { name: "Lunch", items: ["Ugali", "Beans", "Sukuma"] },
      ],
      [
        { name: "Dinner", items: ["Chicken", "Vegetables", "Small ugali"] },
        { name: "Dinner", items: ["Eggs", "Sukuma wiki", "Chapati"] },
        { name: "Dinner", items: ["Fish", "Rice", "Salad"] },
        { name: "Dinner", items: ["Beans", "Chapati"] },
        { name: "Dinner", items: ["Beef stew", "Ugali", "Greens"] },
        { name: "Dinner", items: ["Vegetable stew", "Rice"] },
        { name: "Dinner", items: ["Chicken", "Sukuma", "Ugali"] },
      ],
      [
        { name: "Snack", items: ["Milk", "Banana"] },
        { name: "Snack", items: ["Roasted maize", "Avocado"] },
        { name: "Snack", items: ["Yoghurt", "Fruit"] },
        { name: "Snack", items: ["Boiled eggs", "Orange"] },
        { name: "Snack", items: ["Groundnuts", "Banana"] },
        { name: "Snack", items: ["Milk", "Bread"] },
        { name: "Snack", items: ["Fruit", "Nuts"] },
      ],
    ),
  },
  US: {
    shopping: [
      "Eggs",
      "Oats",
      "Chicken breast",
      "Rice",
      "Greek yogurt",
      "Beans",
      "Broccoli",
      "Bananas",
      "Olive oil",
      "Bread / tortillas",
    ],
    week: buildWeek(
      [
        { name: "Breakfast", items: ["Oats", "Banana", "Eggs"] },
        { name: "Breakfast", items: ["Greek yogurt", "Berries", "Eggs"] },
        { name: "Breakfast", items: ["Eggs", "Toast", "Fruit"] },
        { name: "Breakfast", items: ["Oats", "Peanut butter", "Milk"] },
        { name: "Breakfast", items: ["Egg scramble", "Vegetables", "Toast"] },
        { name: "Breakfast", items: ["Yogurt", "Granola", "Banana"] },
        { name: "Breakfast", items: ["Eggs", "Oats", "Apple"] },
      ],
      [
        { name: "Lunch", items: ["Chicken", "Rice", "Broccoli"] },
        { name: "Lunch", items: ["Turkey wrap", "Salad"] },
        { name: "Lunch", items: ["Beans", "Rice", "Vegetables"] },
        { name: "Lunch", items: ["Salmon / fish", "Potato", "Greens"] },
        { name: "Lunch", items: ["Chicken", "Pasta", "Salad"] },
        { name: "Lunch", items: ["Beef", "Rice", "Vegetables"] },
        { name: "Lunch", items: ["Chicken bowl", "Beans", "Salsa"] },
      ],
      [
        { name: "Dinner", items: ["Chicken", "Sweet potato", "Salad"] },
        { name: "Dinner", items: ["Fish", "Rice", "Vegetables"] },
        { name: "Dinner", items: ["Turkey chili", "Bread"] },
        { name: "Dinner", items: ["Eggs", "Vegetables", "Toast"] },
        { name: "Dinner", items: ["Chicken stir-fry", "Rice"] },
        { name: "Dinner", items: ["Lean beef", "Potato", "Greens"] },
        { name: "Dinner", items: ["Fish", "Salad", "Rice"] },
      ],
      [
        { name: "Snack", items: ["Greek yogurt", "Banana"] },
        { name: "Snack", items: ["Apple", "Peanut butter"] },
        { name: "Snack", items: ["Cottage cheese", "Fruit"] },
        { name: "Snack", items: ["Protein shake / milk", "Banana"] },
        { name: "Snack", items: ["Nuts", "Orange"] },
        { name: "Snack", items: ["Yogurt", "Berries"] },
        { name: "Snack", items: ["Eggs", "Fruit"] },
      ],
    ),
  },
  IN: {
    shopping: [
      "Dal",
      "Rice",
      "Roti flour",
      "Eggs / paneer",
      "Curd",
      "Vegetables",
      "Oil",
      "Spices",
      "Milk",
    ],
    week: buildWeek(
      [
        { name: "Breakfast", items: ["Idli", "Sambar"] },
        { name: "Breakfast", items: ["Eggs", "Roti", "Chutney"] },
        { name: "Breakfast", items: ["Poha", "Curd"] },
        { name: "Breakfast", items: ["Upma", "Banana"] },
        { name: "Breakfast", items: ["Paratha", "Curd"] },
        { name: "Breakfast", items: ["Oats", "Milk", "Egg"] },
        { name: "Breakfast", items: ["Dosa", "Sambar"] },
      ],
      [
        { name: "Lunch", items: ["Rice", "Dal", "Sabzi", "Curd"] },
        { name: "Lunch", items: ["Roti", "Paneer / egg curry", "Salad"] },
        { name: "Lunch", items: ["Rice", "Rajma", "Vegetables"] },
        { name: "Lunch", items: ["Roti", "Chicken curry", "Salad"] },
        { name: "Lunch", items: ["Khichdi", "Curd", "Papad"] },
        { name: "Lunch", items: ["Rice", "Fish curry", "Sabzi"] },
        { name: "Lunch", items: ["Roti", "Dal", "Mixed veg"] },
      ],
      [
        { name: "Dinner", items: ["Roti", "Dal", "Salad"] },
        { name: "Dinner", items: ["Rice", "Egg curry", "Vegetables"] },
        { name: "Dinner", items: ["Roti", "Paneer", "Sabzi"] },
        { name: "Dinner", items: ["Light khichdi", "Curd"] },
        { name: "Dinner", items: ["Chicken", "Roti", "Salad"] },
        { name: "Dinner", items: ["Dal", "Rice", "Vegetables"] },
        { name: "Dinner", items: ["Roti", "Mixed veg", "Curd"] },
      ],
      [
        { name: "Snack", items: ["Buttermilk", "Banana"] },
        { name: "Snack", items: ["Roasted chana", "Fruit"] },
        { name: "Snack", items: ["Curd", "Nuts"] },
        { name: "Snack", items: ["Milk", "Dates"] },
        { name: "Snack", items: ["Fruit", "Peanuts"] },
        { name: "Snack", items: ["Buttermilk", "Banana"] },
        { name: "Snack", items: ["Sprouts", "Lemon"] },
      ],
    ),
  },
};

/** Fallback kit for OTHER / unlisted countries — simple global staples. */
const FALLBACK: CountryFoodKit = {
  shopping: [
    "Eggs",
    "Rice",
    "Beans / lentils",
    "Chicken or fish",
    "Vegetables",
    "Fruit",
    "Milk / yoghurt",
    "Oil",
    "Bread / local carb",
  ],
  week: buildWeek(
    [
      { name: "Breakfast", items: ["Eggs", "Local bread / carb", "Fruit"] },
      { name: "Breakfast", items: ["Oats or pap", "Milk", "Banana"] },
      { name: "Breakfast", items: ["Eggs", "Vegetables", "Bread"] },
      { name: "Breakfast", items: ["Yoghurt", "Fruit", "Nuts"] },
      { name: "Breakfast", items: ["Eggs", "Local carb", "Tea"] },
      { name: "Breakfast", items: ["Beans", "Bread / plantain"] },
      { name: "Breakfast", items: ["Eggs", "Fruit", "Milk"] },
    ],
    [
      { name: "Lunch", items: ["Rice", "Chicken / fish", "Vegetables"] },
      { name: "Lunch", items: ["Beans", "Local carb", "Salad"] },
      { name: "Lunch", items: ["Rice", "Eggs", "Vegetables"] },
      { name: "Lunch", items: ["Fish", "Potato / yam", "Greens"] },
      { name: "Lunch", items: ["Chicken", "Rice", "Vegetables"] },
      { name: "Lunch", items: ["Beans", "Rice", "Stew"] },
      { name: "Lunch", items: ["Lean meat", "Local carb", "Salad"] },
    ],
    [
      { name: "Dinner", items: ["Fish / chicken", "Vegetables", "Small carb"] },
      { name: "Dinner", items: ["Eggs", "Vegetables", "Bread"] },
      { name: "Dinner", items: ["Beans", "Vegetables"] },
      { name: "Dinner", items: ["Soup", "Local carb", "Protein"] },
      { name: "Dinner", items: ["Chicken", "Salad", "Rice"] },
      { name: "Dinner", items: ["Fish", "Vegetables", "Small carb"] },
      { name: "Dinner", items: ["Eggs", "Vegetables", "Fruit"] },
    ],
    [
      { name: "Snack", items: ["Fruit", "Nuts"] },
      { name: "Snack", items: ["Yoghurt", "Banana"] },
      { name: "Snack", items: ["Boiled eggs", "Fruit"] },
      { name: "Snack", items: ["Milk", "Banana"] },
      { name: "Snack", items: ["Groundnuts", "Orange"] },
      { name: "Snack", items: ["Yoghurt", "Fruit"] },
      { name: "Snack", items: ["Nuts", "Banana"] },
    ],
  ),
};

const ALIASES: Record<string, string> = {
  GB: "US",
  CA: "US",
  ZA: "KE",
  PH: "US",
  AE: "US",
};

function kitFor(countryCode: string | null | undefined): CountryFoodKit {
  const code = countryCode || "OTHER";
  if (KITS[code]) return KITS[code]!;
  const alias = ALIASES[code];
  if (alias && KITS[alias]) return KITS[alias]!;
  return FALLBACK;
}

function goalNote(goal: Goal | null | undefined, country: string): string {
  const g = goal ? goalLabel(goal) : "General fitness";
  switch (goal) {
    case "fat_loss":
      return `${g} · ${country} — keep portions moderate, prioritize protein + veg, go easy on oil & late heavy starches.`;
    case "muscle":
      return `${g} · ${country} — eat every meal, add extra eggs/beans/fish on training days.`;
    case "strength":
      return `${g} · ${country} — steady carbs around sessions, solid protein each meal.`;
    default:
      return `${g} · ${country} — balanced local meals, stay consistent all week.`;
  }
}

function adjustForGoal(
  week: DayTemplate[],
  goal: Goal | null | undefined,
): DayTemplate[] {
  if (goal === "fat_loss") {
    return week.map((day) => ({
      ...day,
      meals: day.meals.map((m) =>
        m.name === "Dinner"
          ? {
              ...m,
              notes: "Stop eating 2–3h before bed; keep oil light.",
            }
          : m,
      ),
    }));
  }
  if (goal === "muscle" || goal === "strength") {
    return week.map((day) => ({
      ...day,
      meals: day.meals.map((m) =>
        m.name === "Snack"
          ? {
              ...m,
              items: [...m.items, "Extra eggs or beans if hungry"],
            }
          : m,
      ),
    }));
  }
  return week;
}

/** ISO week key in the athlete's timezone (Mon-based), e.g. 2026-W11. */
export function dietWeekKey(timezone: string, at = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  const local = new Date(Date.UTC(y, m - 1, d));
  // ISO week: Thursday-based year
  const dayNum = local.getUTCDay() || 7;
  local.setUTCDate(local.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(local.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((local.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${local.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/** Build a 7-day local meal plan from country + training goal. */
export function generateWeeklyDietPlan(input: {
  country_code: string | null;
  goal: Goal | null;
  timezone?: string;
}): {
  title: string;
  goalNote: string;
  days: DayTemplate[];
  shoppingNotes: string[];
  country_code: string | null;
  weekKey: string;
} {
  const country = countryLabel(input.country_code);
  const kit = kitFor(input.country_code);
  const week = adjustForGoal(kit.week, input.goal);
  const weekKey = dietWeekKey(input.timezone || "UTC");

  return {
    title: `Weekly diet · ${country}`,
    goalNote: goalNote(input.goal, country),
    days: week,
    shoppingNotes: kit.shopping,
    country_code: input.country_code,
    weekKey,
  };
}
