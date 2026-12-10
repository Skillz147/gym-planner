/**
 * Curated food guide — approximate macros per realistic cooked portion.
 * Values are rounded from FAO/INFOODS West Africa FCT 2019, the Nigerian Food
 * Composition Table, and USDA FoodData Central (see docs/nutrition.md).
 * Home cooking varies (oil especially), so treat numbers as ±15% guides.
 */
import type { Food, FoodRole, MealSlot, Region } from "./types";

type Opts = Partial<
  Pick<Food, "meat" | "fish" | "pork" | "egg" | "dairy" | "budget" | "step" | "max" | "min">
>;

const R: Record<string, Region> = {
  WA: "west_africa",
  EA: "east_africa",
  SAF: "southern_africa",
  SAS: "south_asia",
  SEA: "southeast_asia",
  MENA: "mena",
  G: "global",
};
const S: Record<string, MealSlot> = { B: "breakfast", L: "lunch", D: "dinner", S: "snack" };

function food(
  id: string,
  name: string,
  portion: [number, string, number, string?],
  macros: [number, number, number, number],
  role: FoodRole,
  regions: string,
  slots: string,
  opts: Opts = {},
): Food {
  const [amount, unit, grams, unitPlural] = portion;
  const [kcal, p, c, f] = macros;
  return {
    id,
    name,
    portion: { amount, unit, grams, unitPlural },
    kcal,
    p,
    c,
    f,
    role,
    regions: regions.split(" ").map((r) => R[r]!),
    slots: slots.split("").map((x) => S[x]!),
    step: opts.step ?? 0.5,
    max: opts.max ?? 3,
    ...opts,
  };
}

const M = { meat: true } as const;
const FI = { fish: true } as const;
const E = { egg: true, step: 1, max: 4 } as const;
const D = { dairy: true } as const;
const $ = { budget: true } as const;

export const FOODS: Food[] = [
  // ── Proteins (global staples) ────────────────────────────────────────
  food("egg", "Boiled eggs", [1, "egg", 50, "eggs"], [72, 6, 0.5, 5], "protein", "G", "BLDS", { ...E, ...$ }),
  food("chicken_breast", "Grilled chicken breast", [1, "piece", 120, "pieces"], [200, 37, 0, 4.5], "protein", "G", "LD", M),
  food("chicken_leg", "Chicken (leg/thigh, stewed)", [1, "piece", 100, "pieces"], [230, 24, 0, 14], "protein", "G", "LD", { ...M, ...$ }),
  food("beef_lean", "Lean beef", [1, "portion", 100, "portions"], [220, 26, 0, 12], "protein", "G", "LD", M),
  food("tilapia", "Grilled tilapia", [1, "piece", 120, "pieces"], [155, 31, 0, 3], "protein", "G", "LD", FI),
  food("mackerel", "Mackerel (titus), grilled or stewed", [1, "piece", 120, "pieces"], [245, 23, 0, 17], "protein", "G WA", "LD", { ...FI, ...$ }),
  food("sardines", "Sardines (drained)", [1, "tin", 90, "tins"], [190, 22, 0, 11], "protein", "G", "BLDS", { ...FI, ...$, step: 1, max: 2 }),
  food("tuna", "Tuna (canned in water)", [1, "tin", 120, "tins"], [140, 31, 0, 1.5], "protein", "G", "LD", { ...FI, step: 0.5, max: 2 }),
  food("salmon", "Salmon fillet", [1, "fillet", 120, "fillets"], [250, 27, 0, 15], "protein", "G", "LD", FI),
  food("greek_yogurt", "Greek yoghurt (low-fat)", [1, "cup", 170, "cups"], [100, 17, 6, 0.7], "protein", "G MENA", "BS", D),
  food("yogurt", "Plain yoghurt", [1, "cup", 245, "cups"], [150, 8.5, 11.5, 8], "protein", "G WA EA SAS MENA", "BS", { ...D, max: 1.5 }),
  food("milk", "Milk", [1, "cup", 250, "cups"], [150, 8, 12, 8], "drink", "G", "BS", { ...D, ...$, max: 2 }),
  food("milk_powder", "Powdered milk", [2, "tbsp", 13], [65, 3.5, 5, 3.5], "drink", "G WA", "B", { ...D, ...$, step: 1, max: 2 }),
  food("cottage_cheese", "Cottage cheese", [0.5, "cup", 113, "cups"], [95, 12, 4, 2.5], "protein", "G", "BS", D),
  food("tofu", "Firm tofu", [1, "block", 150, "blocks"], [215, 23, 4, 13], "protein", "G SEA", "LD", { max: 2 }),
  food("lentils", "Lentils (cooked)", [1, "cup", 200, "cups"], [230, 18, 40, 1], "protein", "G SAS MENA EA", "LD", $),
  food("chickpeas", "Chickpeas (cooked)", [1, "cup", 165, "cups"], [270, 14.5, 45, 4], "protein", "G SAS MENA", "LD", $),

  // ── West Africa ─────────────────────────────────────────────────────
  food("beans_porridge", "Beans porridge (light palm oil)", [1, "cup", 220, "cups"], [350, 15, 42, 14], "protein", "WA", "BLD", $),
  food("beans_boiled", "Boiled beans (honey beans / cowpea)", [1, "cup", 200, "cups"], [230, 15.5, 41.5, 1], "protein", "WA EA SAF G", "BLD", $),
  food("moi_moi", "Moi moi", [1, "wrap", 150, "wraps"], [230, 13, 21, 9], "protein", "WA", "BLD", { ...$, step: 1, max: 3 }),
  food("akara", "Akara (bean fritters)", [3, "ball", 75, "balls"], [230, 9, 14, 15], "protein", "WA", "BS", { ...$, step: 1, max: 2 }),
  food("suya", "Beef suya", [1, "portion", 100, "portions"], [250, 27, 6, 13], "protein", "WA", "DS", M),
  food("catfish_pepper_soup", "Catfish pepper soup", [1, "bowl", 350, "bowls"], [200, 27, 3, 9], "dish", "WA", "LD", { ...FI, step: 1, max: 2 }),
  food("egusi_soup", "Egusi soup", [1, "serving", 250, "servings"], [330, 12, 8, 28], "dish", "WA", "LD", { step: 1, max: 1 }),
  food("okra_soup", "Okra soup (light oil)", [1, "serving", 250, "servings"], [120, 6, 10, 7], "dish", "WA", "LD", { ...$, step: 1, max: 1 }),
  food("efo_riro", "Efo riro / vegetable soup", [1, "serving", 200, "servings"], [160, 7, 8, 12], "dish", "WA", "LD", { step: 1, max: 1 }),
  food("groundnut_soup", "Groundnut soup", [1, "bowl", 250, "bowls"], [280, 10, 10, 22], "dish", "WA", "LD", { step: 1, max: 1 }),
  food("light_soup", "Light soup", [1, "bowl", 300, "bowls"], [120, 5, 10, 6], "dish", "WA", "LD", { ...$, step: 1, max: 1 }),
  food("tomato_stew", "Tomato stew", [0.5, "cup", 120, "cups"], [130, 1.5, 8, 10], "fat", "WA EA", "BLD", { step: 0.5, max: 1 }),
  food("rice", "White rice (cooked)", [1, "cup", 160, "cups"], [205, 4.3, 45, 0.4], "carb", "G", "LD", $),
  food("jollof_rice", "Jollof rice", [1, "cup", 200, "cups"], [300, 5, 50, 9], "carb", "WA", "LD", { max: 2.5 }),
  food("ofada_rice", "Ofada / brown rice (cooked)", [1, "cup", 195, "cups"], [215, 5, 45, 1.8], "carb", "WA G", "LD"),
  food("yam_boiled", "Boiled yam", [2, "slice", 200, "slices"], [230, 3, 55, 0.3], "carb", "WA", "BLD", $),
  food("yam_porridge", "Yam porridge (asaro)", [1, "cup", 250, "cups"], [280, 4, 48, 8], "carb", "WA", "LD", $),
  food("pounded_yam", "Pounded yam", [1, "wrap", 250, "wraps"], [295, 4, 70, 0.3], "carb", "WA", "LD", { max: 2 }),
  food("eba", "Eba (garri)", [1, "wrap", 230, "wraps"], [285, 1, 69, 0.4], "carb", "WA", "LD", { ...$, max: 2 }),
  food("amala", "Amala", [1, "wrap", 230, "wraps"], [270, 2.5, 64, 0.3], "carb", "WA", "LD", { ...$, max: 2 }),
  food("semo", "Semo / wheat swallow", [1, "wrap", 230, "wraps"], [290, 10, 58, 1], "carb", "WA G", "LD", { max: 2 }),
  food("plantain_boiled", "Boiled plantain", [1, "plantain", 180, "plantains"], [210, 1.5, 56, 0.5], "carb", "WA EA", "BLD", { ...$, max: 2 }),
  food("plantain_roasted", "Roasted plantain (boli)", [1, "plantain", 180, "plantains"], [215, 2, 57, 0.6], "carb", "WA", "LDS", { ...$, max: 2 }),
  food("dodo", "Dodo (fried plantain)", [1, "cup", 100, "cups"], [240, 1, 40, 9], "carb", "WA", "BLD", { max: 1.5 }),
  food("pap", "Pap / ogi (akamu)", [1, "bowl", 250, "bowls"], [140, 1, 32, 0.8], "carb", "WA", "B", { ...$, max: 2, min: 1 }),
  food("bread", "Bread", [2, "slice", 60, "slices"], [160, 5, 30, 2], "carb", "G", "BS", { ...$, step: 0.5, max: 2 }),
  food("bread_wheat", "Wholewheat bread", [2, "slice", 64, "slices"], [160, 8, 28, 2], "carb", "G", "BS", { step: 0.5, max: 2 }),
  food("boiled_corn", "Boiled corn", [1, "cob", 150, "cobs"], [155, 5, 34, 2], "carb", "WA EA SAF", "S", { ...$, step: 1, max: 2 }),
  food("banku", "Banku", [1, "ball", 250, "balls"], [300, 4, 68, 1], "carb", "WA", "LD", { ...$, max: 1.5 }),
  food("kenkey", "Kenkey", [1, "ball", 250, "balls"], [290, 5, 64, 2], "carb", "WA", "LD", { ...$, max: 1.5 }),
  food("fufu", "Fufu", [1, "wrap", 250, "wraps"], [330, 1.5, 80, 0.5], "carb", "WA", "LD", { ...$, max: 1.5 }),
  food("waakye", "Waakye (rice & beans)", [1, "cup", 200, "cups"], [280, 10, 55, 2], "carb", "WA", "LD", $),
  food("tiger_nut_drink", "Tiger nut drink (kunu aya)", [1, "cup", 250, "cups"], [150, 2, 25, 5], "drink", "WA", "S", { max: 1 }),

  // ── East & Southern Africa ──────────────────────────────────────────
  food("ugali", "Ugali / pap (maize)", [1, "cup", 250, "cups"], [270, 6, 58, 1.2], "carb", "EA SAF", "LD", { ...$, max: 2 }),
  food("sukuma", "Sukuma wiki (sautéed greens)", [1, "cup", 150, "cups"], [80, 3, 7, 5], "veg", "EA", "BLD", $),
  food("chapati", "Chapati", [1, "chapati", 70, "chapatis"], [220, 5, 33, 7], "carb", "EA SAS", "BLD", { step: 1, max: 3 }),
  food("githeri", "Githeri (maize & beans)", [1, "cup", 220, "cups"], [250, 10, 42, 3.5], "carb", "EA", "LD", $),
  food("nyama_choma", "Nyama choma (grilled beef/goat)", [1, "portion", 120, "portions"], [290, 30, 0, 18], "protein", "EA SAF", "LD", M),
  food("uji", "Uji (millet porridge)", [1, "cup", 250, "cups"], [130, 3, 27, 1], "carb", "EA", "B", $),
  food("chakalaka", "Chakalaka", [0.5, "cup", 120, "cups"], [90, 3, 14, 3], "veg", "SAF", "LD", $),
  food("boerewors", "Boerewors", [1, "portion", 100, "portions"], [280, 15, 2, 24], "protein", "SAF", "LD", { ...M, pork: true }),

  // ── South Asia ──────────────────────────────────────────────────────
  food("dal", "Dal (tempered)", [1, "cup", 200, "cups"], [200, 12, 30, 4], "protein", "SAS", "LD", $),
  food("roti", "Roti", [2, "roti", 80, "roti"], [240, 8, 46, 3], "carb", "SAS", "BLD", { step: 0.5, max: 2 }),
  food("paneer", "Paneer", [1, "portion", 80, "portions"], [210, 14.5, 3, 16], "protein", "SAS", "LD", { ...D, max: 2 }),
  food("idli", "Idli", [3, "piece", 120, "pieces"], [175, 6, 36, 0.6], "carb", "SAS", "B", { step: 1, max: 2 }),
  food("chana_masala", "Chana masala", [1, "cup", 240, "cups"], [270, 12, 40, 8], "protein", "SAS", "LD", $),
  food("poha", "Poha", [1, "cup", 160, "cups"], [250, 5, 45, 6], "carb", "SAS", "B", $),

  // ── Southeast Asia ──────────────────────────────────────────────────
  food("chicken_adobo", "Chicken adobo", [1, "portion", 150, "portions"], [300, 28, 3, 19], "protein", "SEA", "LD", M),
  food("tinola", "Chicken tinola", [1, "bowl", 400, "bowls"], [220, 25, 8, 9], "dish", "SEA", "LD", { ...M, step: 1, max: 2 }),
  food("bangus", "Grilled bangus (milkfish)", [1, "piece", 120, "pieces"], [210, 25, 0, 12], "protein", "SEA", "LD", FI),
  food("monggo", "Ginisang monggo (mung beans)", [1, "cup", 240, "cups"], [220, 14, 35, 3], "protein", "SEA", "LD", $),
  food("sweet_potato", "Sweet potato", [1, "medium", 150, "medium"], [130, 2.5, 30, 0.2], "carb", "G SEA EA WA", "BLDS", $),

  // ── Middle East ─────────────────────────────────────────────────────
  food("hummus", "Hummus", [0.25, "cup", 60, "cups"], [100, 5, 8, 6], "fat", "MENA G", "BLS", { max: 2 }),
  food("pita", "Wholewheat pita", [1, "pita", 64, "pitas"], [170, 6, 35, 1.7], "carb", "MENA", "BLD", { step: 0.5, max: 2 }),
  food("foul", "Foul medames", [1, "cup", 250, "cups"], [270, 14, 38, 7], "protein", "MENA", "BL", $),
  food("chicken_shawarma", "Chicken shawarma (plate, no fries)", [1, "plate", 200, "plates"], [330, 34, 6, 18], "protein", "MENA", "LD", M),
  food("dates", "Dates", [3, "date", 24, "dates"], [70, 0.6, 18, 0.1], "fruit", "MENA WA G", "BS", { step: 1, max: 2 }),

  // ── Global carbs ────────────────────────────────────────────────────
  food("oats", "Oats", [0.5, "cup dry", 40, "cups dry"], [150, 5, 27, 2.6], "carb", "G", "B", { ...$, max: 2.5, min: 1 }),
  food("potato", "Potato (boiled/baked)", [1, "medium", 170, "medium"], [160, 4, 37, 0.2], "carb", "G SAF", "LD", $),
  food("pasta", "Wholewheat pasta (cooked)", [1, "cup", 140, "cups"], [175, 7.5, 37, 0.8], "carb", "G", "LD"),
  food("quinoa", "Quinoa (cooked)", [1, "cup", 185, "cups"], [220, 8, 39, 3.5], "carb", "G", "LD"),
  food("tortilla", "Wholewheat wrap", [1, "wrap", 64, "wraps"], [190, 6, 32, 4.5], "carb", "G", "LD", { step: 1, max: 2 }),

  // ── Veg, fruit, fats ────────────────────────────────────────────────
  food("salad", "Mixed salad (cabbage, carrot, cucumber)", [1.5, "cup", 150, "cups"], [40, 2, 8, 0.3], "veg", "G", "LD", { ...$, step: 1, max: 2 }),
  food("cucumber_garden_egg", "Cucumber & garden egg", [1, "cup", 150, "cups"], [30, 1, 6, 0.2], "veg", "WA", "LDS", { ...$, step: 1, max: 2 }),
  food("broccoli", "Steamed broccoli / greens", [1, "cup", 150, "cups"], [55, 3.7, 11, 0.6], "veg", "G", "LD", { step: 1, max: 2 }),
  food("banana", "Banana", [1, "banana", 120, "bananas"], [105, 1.3, 27, 0.4], "fruit", "G", "BS", { ...$, step: 1, max: 2 }),
  food("orange", "Orange", [1, "orange", 130, "oranges"], [62, 1.2, 15.4, 0.2], "fruit", "G", "BS", { ...$, step: 1, max: 2 }),
  food("pawpaw", "Pawpaw (papaya)", [1, "cup", 145, "cups"], [62, 0.7, 16, 0.4], "fruit", "G WA SEA", "BS", { ...$, step: 1, max: 2 }),
  food("watermelon", "Watermelon", [2, "cup", 300, "cups"], [90, 1.8, 23, 0.5], "fruit", "G", "S", { step: 1, max: 1 }),
  food("apple", "Apple", [1, "apple", 180, "apples"], [95, 0.5, 25, 0.3], "fruit", "G", "S", { step: 1, max: 2 }),
  food("groundnuts", "Roasted groundnuts", [1, "handful", 30, "handfuls"], [170, 7.5, 5, 14.5], "fat", "G", "S", { ...$, step: 0.5, max: 2 }),
  food("peanut_butter", "Peanut butter", [1, "tbsp", 16], [95, 3.5, 3, 8], "fat", "G", "BS", { step: 1, max: 2 }),
  food("almonds", "Almonds", [1, "handful", 28, "handfuls"], [165, 6, 6, 14], "fat", "G", "S", { step: 0.5, max: 1.5 }),
  food("avocado", "Avocado", [0.5, "avocado", 70, "avocados"], [115, 1.4, 6, 10.5], "fat", "G EA", "BLD", { step: 1, max: 2 }),
];

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(
  FOODS.map((f) => [f.id, f]),
);

export function regionForCountry(code: string | null | undefined): Region {
  switch ((code ?? "").toUpperCase()) {
    case "NG":
    case "GH":
      return "west_africa";
    case "KE":
      return "east_africa";
    case "ZA":
      return "southern_africa";
    case "IN":
      return "south_asia";
    case "PH":
      return "southeast_asia";
    case "AE":
      return "mena";
    default:
      return "global";
  }
}

export function foodAllowed(
  food: Food,
  prefs: readonly string[],
): boolean {
  if (prefs.includes("vegetarian") && (food.meat || food.fish)) return false;
  if (prefs.includes("no_pork") && food.pork) return false;
  if (prefs.includes("no_dairy") && food.dairy) return false;
  return true;
}

/** Foods for a region (+ global staples), filtered by preferences. */
export function foodsFor(region: Region, prefs: readonly string[]): Food[] {
  return FOODS.filter(
    (f) =>
      (f.regions.includes(region) || f.regions.includes("global")) &&
      foodAllowed(f, prefs),
  );
}
