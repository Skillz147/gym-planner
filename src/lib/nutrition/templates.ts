/**
 * Meal templates — realistic local combinations. Quantities are starting
 * points; the generator scales protein + carb portions to hit targets.
 */
import type { MealSlot, Region } from "./types";

export type MealTemplate = {
  name: string;
  slot: MealSlot;
  items: [foodId: string, qty: number][];
  regions: Region[];
  /** Restrict to specific countries inside a region (e.g. GH-only dishes). */
  countries?: string[];
};

function t(
  slot: MealSlot,
  regions: Region[],
  name: string,
  items: [string, number][],
  countries?: string[],
): MealTemplate {
  return { slot, regions, name, items, countries };
}

const WA: Region[] = ["west_africa"];
const EA: Region[] = ["east_africa"];
const SAF: Region[] = ["southern_africa"];
const SAS: Region[] = ["south_asia"];
const SEA: Region[] = ["southeast_asia"];
const MENA: Region[] = ["mena"];
const G: Region[] = ["global"];
const NG = ["NG"];
const GH = ["GH"];

export const MEAL_TEMPLATES: MealTemplate[] = [
  // ── West Africa: breakfast ──────────────────────────────────────────
  t("breakfast", WA, "Eggs, bread & banana", [["egg", 2], ["bread", 1], ["banana", 1]]),
  t("breakfast", WA, "Oats with milk & eggs", [["oats", 1], ["milk_powder", 1], ["egg", 2]]),
  t("breakfast", WA, "Pap with moi moi", [["pap", 1], ["moi_moi", 1], ["milk_powder", 1]], NG),
  t("breakfast", WA, "Boiled yam & egg sauce", [["yam_boiled", 1], ["egg", 2], ["tomato_stew", 0.5]]),
  t("breakfast", WA, "Pap with akara", [["pap", 1], ["akara", 1], ["egg", 1]]),
  t("breakfast", WA, "Beans & boiled plantain", [["beans_boiled", 1], ["plantain_boiled", 0.5]]),
  t("breakfast", WA, "Bread, sardines & cucumber", [["bread", 1], ["sardines", 1], ["cucumber_garden_egg", 1]]),
  t("breakfast", WA, "Hausa koko with koose", [["pap", 1], ["akara", 1], ["egg", 1]], GH),
  // ── West Africa: lunch ──────────────────────────────────────────────
  t("lunch", WA, "Jollof rice, chicken & salad", [["jollof_rice", 1], ["chicken_breast", 1], ["salad", 1]]),
  t("lunch", WA, "Eba & egusi with fish", [["eba", 1], ["egusi_soup", 1], ["tilapia", 1]], NG),
  t("lunch", WA, "Rice & stew with beef", [["rice", 1.5], ["tomato_stew", 0.5], ["beef_lean", 1], ["salad", 1]]),
  t("lunch", WA, "Pounded yam & efo riro with chicken", [["pounded_yam", 1], ["efo_riro", 1], ["chicken_breast", 1]], NG),
  t("lunch", WA, "Beans, plantain & fish", [["beans_boiled", 1], ["plantain_boiled", 1], ["mackerel", 1]]),
  t("lunch", WA, "Amala & okra soup with beef", [["amala", 1], ["okra_soup", 1], ["beef_lean", 1]], NG),
  t("lunch", WA, "Yam porridge & fish", [["yam_porridge", 1], ["mackerel", 1], ["cucumber_garden_egg", 1]]),
  t("lunch", WA, "Ofada rice, stew & eggs", [["ofada_rice", 1.5], ["tomato_stew", 0.5], ["egg", 2], ["salad", 1]], NG),
  t("lunch", WA, "Banku & okro stew with tilapia", [["banku", 1], ["okra_soup", 1], ["tilapia", 1]], GH),
  t("lunch", WA, "Waakye with egg & fish", [["waakye", 1.5], ["egg", 1], ["mackerel", 1], ["tomato_stew", 0.5]], GH),
  t("lunch", WA, "Fufu & light soup with chicken", [["fufu", 1], ["light_soup", 1], ["chicken_breast", 1]], GH),
  t("lunch", WA, "Rice & groundnut soup with chicken", [["rice", 1], ["groundnut_soup", 1], ["chicken_breast", 1]], GH),
  // ── West Africa: dinner ─────────────────────────────────────────────
  t("dinner", WA, "Catfish pepper soup & yam", [["catfish_pepper_soup", 1], ["yam_boiled", 0.5]]),
  t("dinner", WA, "Moi moi, eggs & salad", [["moi_moi", 1], ["egg", 2], ["cucumber_garden_egg", 1]]),
  t("dinner", WA, "Okra soup & semo with fish", [["semo", 0.5], ["okra_soup", 1], ["tilapia", 1]]),
  t("dinner", WA, "Suya, boli & salad", [["suya", 1], ["plantain_roasted", 0.5], ["cucumber_garden_egg", 1]], NG),
  t("dinner", WA, "Chicken, efo riro & rice", [["chicken_breast", 1], ["efo_riro", 1], ["rice", 0.5]]),
  t("dinner", WA, "Beans porridge & eggs", [["beans_porridge", 1], ["egg", 1]]),
  t("dinner", WA, "Grilled tilapia, plantain & salad", [["tilapia", 1], ["plantain_boiled", 1], ["salad", 1]]),
  t("dinner", WA, "Kenkey, fish & pepper", [["kenkey", 0.5], ["tilapia", 1], ["salad", 1]], GH),
  // ── West Africa: vegetarian-friendly ────────────────────────────────
  t("lunch", WA, "Beans & plantain with egg", [["beans_boiled", 1], ["plantain_boiled", 1], ["egg", 1]]),
  t("lunch", WA, "Jollof rice, moi moi & salad", [["jollof_rice", 1], ["moi_moi", 1], ["salad", 1]]),
  t("lunch", WA, "Rice & beans with stew", [["rice", 1], ["beans_boiled", 1], ["tomato_stew", 0.5], ["salad", 1]]),
  t("dinner", WA, "Egg stew & boiled yam", [["egg", 2], ["tomato_stew", 0.5], ["yam_boiled", 1], ["cucumber_garden_egg", 1]]),
  t("dinner", WA, "Moi moi & boiled plantain", [["moi_moi", 1], ["plantain_boiled", 0.5], ["salad", 1]]),
  t("dinner", WA, "Beans & boiled yam", [["beans_boiled", 1], ["yam_boiled", 0.5], ["cucumber_garden_egg", 1]]),
  // ── West Africa: snacks ─────────────────────────────────────────────
  t("snack", WA, "Groundnuts & banana", [["groundnuts", 1], ["banana", 1]]),
  t("snack", WA, "Yoghurt & pawpaw", [["yogurt", 1], ["pawpaw", 1]]),
  t("snack", WA, "Boiled eggs & orange", [["egg", 2], ["orange", 1]]),
  t("snack", WA, "Boiled corn & groundnuts", [["boiled_corn", 1], ["groundnuts", 0.5]]),
  t("snack", WA, "Milk & banana", [["milk", 1], ["banana", 1]]),
  t("snack", WA, "Tiger nut drink & dates", [["tiger_nut_drink", 1], ["dates", 1]]),

  // ── East Africa ─────────────────────────────────────────────────────
  t("breakfast", EA, "Eggs, chapati & sukuma", [["egg", 2], ["chapati", 1], ["sukuma", 1]]),
  t("breakfast", EA, "Uji, milk & banana", [["uji", 1], ["milk", 1], ["banana", 1]]),
  t("breakfast", EA, "Oats, milk & eggs", [["oats", 1], ["milk", 1], ["egg", 2]]),
  t("lunch", EA, "Ugali, sukuma & beef", [["ugali", 1], ["sukuma", 1], ["beef_lean", 1]]),
  t("lunch", EA, "Githeri & avocado", [["githeri", 1.5], ["avocado", 1], ["egg", 1]]),
  t("lunch", EA, "Rice, beans & cabbage", [["rice", 1], ["beans_boiled", 1], ["salad", 1]]),
  t("dinner", EA, "Ugali, fish & greens", [["ugali", 0.5], ["tilapia", 1], ["sukuma", 1]]),
  t("dinner", EA, "Chapati & chicken stew", [["chapati", 1], ["chicken_leg", 1], ["sukuma", 1]]),
  t("dinner", EA, "Lentils, rice & greens", [["lentils", 1], ["rice", 0.5], ["sukuma", 1]]),
  t("snack", EA, "Boiled corn & milk", [["boiled_corn", 1], ["milk", 1]]),
  t("snack", EA, "Yoghurt & banana", [["yogurt", 1], ["banana", 1]]),
  t("snack", EA, "Groundnuts & orange", [["groundnuts", 1], ["orange", 1]]),

  // ── Southern Africa ─────────────────────────────────────────────────
  t("breakfast", SAF, "Maize porridge, milk & egg", [["ugali", 0.5], ["milk", 1], ["egg", 2]]),
  t("breakfast", SAF, "Oats, peanut butter & banana", [["oats", 1], ["peanut_butter", 1], ["banana", 1]]),
  t("lunch", SAF, "Pap, chakalaka & chicken", [["ugali", 1], ["chakalaka", 1], ["chicken_breast", 1]]),
  t("lunch", SAF, "Beans, potato & salad", [["beans_boiled", 1], ["potato", 1], ["salad", 1]]),
  t("lunch", SAF, "Boerewors, pap & chakalaka", [["boerewors", 1], ["ugali", 1], ["chakalaka", 1]]),
  t("dinner", SAF, "Grilled beef, pap & greens", [["nyama_choma", 1], ["ugali", 0.5], ["broccoli", 1]]),
  t("dinner", SAF, "Fish, potato & salad", [["tilapia", 1], ["potato", 1], ["salad", 1]]),
  t("snack", SAF, "Boiled corn & yoghurt", [["boiled_corn", 1], ["yogurt", 1]]),

  // ── South Asia ──────────────────────────────────────────────────────
  t("breakfast", SAS, "Idli & dal", [["idli", 1], ["dal", 0.5], ["egg", 1]]),
  t("breakfast", SAS, "Poha, curd & egg", [["poha", 1], ["yogurt", 0.5], ["egg", 2]]),
  t("breakfast", SAS, "Egg bhurji & roti", [["egg", 3], ["roti", 1]]),
  t("lunch", SAS, "Dal, rice & salad", [["dal", 1], ["rice", 1], ["salad", 1], ["yogurt", 0.5]]),
  t("lunch", SAS, "Paneer, roti & salad", [["paneer", 1], ["roti", 1], ["salad", 1]]),
  t("lunch", SAS, "Chicken curry & rice", [["chicken_breast", 1], ["rice", 1], ["broccoli", 1]]),
  t("dinner", SAS, "Chana masala & roti", [["chana_masala", 1], ["roti", 1], ["salad", 1]]),
  t("dinner", SAS, "Fish curry & rice", [["tilapia", 1], ["rice", 0.5], ["broccoli", 1]]),
  t("dinner", SAS, "Dal, roti & curd", [["dal", 1], ["roti", 1], ["yogurt", 0.5]]),
  t("snack", SAS, "Curd & fruit", [["yogurt", 1], ["banana", 1]]),
  t("snack", SAS, "Roasted chana & milk", [["chickpeas", 0.5], ["milk", 1]]),

  // ── Southeast Asia ──────────────────────────────────────────────────
  t("breakfast", SEA, "Eggs, rice & fruit", [["egg", 2], ["rice", 1], ["pawpaw", 1]]),
  t("breakfast", SEA, "Oats, milk & banana", [["oats", 1], ["milk", 1], ["banana", 1]]),
  t("lunch", SEA, "Chicken adobo & rice", [["chicken_adobo", 1], ["rice", 1], ["broccoli", 1]]),
  t("lunch", SEA, "Monggo, fish & rice", [["monggo", 1], ["bangus", 0.5], ["rice", 1]]),
  t("lunch", SEA, "Tofu, rice & greens", [["tofu", 1], ["rice", 1], ["broccoli", 1]]),
  t("dinner", SEA, "Chicken tinola & rice", [["tinola", 1], ["rice", 0.5]]),
  t("dinner", SEA, "Grilled bangus, rice & salad", [["bangus", 1], ["rice", 0.5], ["salad", 1]]),
  t("snack", SEA, "Sweet potato & egg", [["sweet_potato", 1], ["egg", 1]]),
  t("snack", SEA, "Banana & milk", [["banana", 1], ["milk", 1]]),

  // ── Middle East ─────────────────────────────────────────────────────
  t("breakfast", MENA, "Foul, eggs & pita", [["foul", 1], ["egg", 1], ["pita", 0.5]]),
  t("breakfast", MENA, "Greek yoghurt, oats & dates", [["greek_yogurt", 1], ["oats", 1], ["dates", 1]]),
  t("lunch", MENA, "Chicken shawarma plate & salad", [["chicken_shawarma", 1], ["rice", 1], ["salad", 1]]),
  t("lunch", MENA, "Lentils, rice & salad", [["lentils", 1], ["rice", 1], ["salad", 1]]),
  t("dinner", MENA, "Grilled fish, salad & pita", [["tilapia", 1], ["salad", 1], ["pita", 1]]),
  t("dinner", MENA, "Chicken, hummus & pita", [["chicken_breast", 1], ["hummus", 1], ["pita", 1]]),
  t("snack", MENA, "Dates & yoghurt", [["dates", 1], ["yogurt", 1]]),
  t("snack", MENA, "Hummus & apple", [["hummus", 1], ["apple", 1]]),

  // ── Global ──────────────────────────────────────────────────────────
  t("breakfast", G, "Oats, Greek yoghurt & banana", [["oats", 1], ["greek_yogurt", 1], ["banana", 1]]),
  t("breakfast", G, "Eggs on toast with avocado", [["egg", 2], ["bread_wheat", 1], ["avocado", 1]]),
  t("breakfast", G, "Cottage cheese, toast & fruit", [["cottage_cheese", 1], ["bread_wheat", 1], ["orange", 1]]),
  t("breakfast", G, "Oats, milk & peanut butter", [["oats", 1], ["milk", 1], ["peanut_butter", 1]]),
  t("lunch", G, "Chicken, rice & broccoli", [["chicken_breast", 1], ["rice", 1], ["broccoli", 1]]),
  t("lunch", G, "Tuna wrap & salad", [["tuna", 1], ["tortilla", 1], ["salad", 1]]),
  t("lunch", G, "Lentil & chickpea bowl", [["lentils", 1], ["quinoa", 0.5], ["salad", 1]]),
  t("lunch", G, "Beef, pasta & salad", [["beef_lean", 1], ["pasta", 1], ["salad", 1]]),
  t("dinner", G, "Salmon, potato & greens", [["salmon", 1], ["potato", 1], ["broccoli", 1]]),
  t("dinner", G, "Chicken, sweet potato & salad", [["chicken_breast", 1], ["sweet_potato", 1], ["salad", 1]]),
  t("dinner", G, "Tofu stir-fry & rice", [["tofu", 1], ["rice", 1], ["broccoli", 1]]),
  t("dinner", G, "Omelette, potato & salad", [["egg", 3], ["potato", 1], ["salad", 1]]),
  t("snack", G, "Apple & peanut butter", [["apple", 1], ["peanut_butter", 1]]),
  t("snack", G, "Greek yoghurt & banana", [["greek_yogurt", 1], ["banana", 1]]),
  t("snack", G, "Almonds & orange", [["almonds", 1], ["orange", 1]]),
  t("snack", G, "Boiled eggs & fruit", [["egg", 2], ["apple", 1]]),
  t("snack", G, "Milk & banana", [["milk", 1], ["banana", 1]]),
];
