/**
 * Deterministic, target-aware meal planner. Used directly as the offline /
 * no-AI plan, and to re-fit AI plans onto the curated food guide.
 */
import { goalLabel } from "@/lib/plan-generator";
import { countryLabel } from "@/lib/countries";
import { FOOD_BY_ID, foodAllowed, foodsFor, regionForCountry } from "./foods";
import { MEAL_TEMPLATES, type MealTemplate } from "./templates";
import { computeNutritionTargets } from "./targets";
import {
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  WEEKDAY_LABELS,
  type DietPreference,
  type Food,
  type Macros,
  type MealSlot,
  type NutritionProfile,
  type NutritionTargets,
  type PlanItem,
  type PlannedDay,
  type PlannedMeal,
  type Region,
  type ResolvedDay,
  type ResolvedMeal,
  type ResolvedPlan,
} from "./types";

/** Share of daily calories / protein per meal slot. */
export const SLOT_SHARE: Record<MealSlot, { kcal: number; protein: number }> = {
  breakfast: { kcal: 0.25, protein: 0.25 },
  lunch: { kcal: 0.32, protein: 0.3 },
  dinner: { kcal: 0.28, protein: 0.3 },
  snack: { kcal: 0.15, protein: 0.15 },
};

const ZERO: Macros = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };

function add(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein_g: a.protein_g + b.protein_g,
    carbs_g: a.carbs_g + b.carbs_g,
    fat_g: a.fat_g + b.fat_g,
  };
}

function roundMacros(m: Macros): Macros {
  return {
    kcal: Math.round(m.kcal),
    protein_g: Math.round(m.protein_g),
    carbs_g: Math.round(m.carbs_g),
    fat_g: Math.round(m.fat_g),
  };
}

export function itemMacros(item: PlanItem): Macros {
  const f = FOOD_BY_ID[item.food_id];
  if (!f) return ZERO;
  return {
    kcal: f.kcal * item.qty,
    protein_g: f.p * item.qty,
    carbs_g: f.c * item.qty,
    fat_g: f.f * item.qty,
  };
}

export function mealMacros(items: PlanItem[]): Macros {
  return items.reduce((acc, i) => add(acc, itemMacros(i)), ZERO);
}

/** Protein grams per kcal — lean sources ≥ 0.1, mixed (beans, akara) lower. */
function density(f: Food): number {
  return f.p / Math.max(1, f.kcal);
}

function snap(qty: number, food: Food): number {
  const step = food.step || 0.5;
  const min = food.min ?? step;
  const v = Math.round(qty / step) * step;
  return Math.min(food.max, Math.max(min, Math.round(v * 100) / 100));
}

const FRACTIONS: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };

function prettyAmount(n: number): string {
  const whole = Math.floor(n);
  const frac = Math.round((n - whole) * 100) / 100;
  const fracText = FRACTIONS[String(frac)] ?? (frac ? String(frac).slice(1) : "");
  if (!whole) return fracText || "0";
  return `${whole}${fracText}`;
}

const SHOW_GRAMS = new Set(["cup", "bowl", "serving", "portion", "plate", "wrap", "ball", "fillet", "piece", "block", "cup dry"]);

export function formatItem(item: PlanItem): string {
  const f = FOOD_BY_ID[item.food_id];
  if (!f) return item.food_id;
  const amount = Math.round(item.qty * f.portion.amount * 100) / 100;
  if (f.portion.unit === "egg") return `${f.name} — ${prettyAmount(amount)}`;
  const unit = amount > 1 && f.portion.unitPlural ? f.portion.unitPlural : f.portion.unit;
  const grams = Math.round((item.qty * f.portion.grams) / 10) * 10;
  const gramsText = SHOW_GRAMS.has(f.portion.unit) ? ` (~${grams} g)` : "";
  return `${f.name} — ${prettyAmount(amount)} ${unit}${gramsText}`;
}

/** Swap foods the athlete can't eat for an allowed food with the same role. */
export function substituteItems(
  items: PlanItem[],
  region: Region,
  prefs: readonly DietPreference[],
  slot: MealSlot,
): PlanItem[] {
  const pool = foodsFor(region, prefs);
  const used = new Set(items.map((i) => i.food_id));
  const out: PlanItem[] = [];
  for (const item of items) {
    const f = FOOD_BY_ID[item.food_id];
    if (!f) continue;
    if (foodAllowed(f, prefs)) {
      out.push(item);
      continue;
    }
    // Best like-for-like swap: same role + slot, leanest first, local foods favoured.
    const score = (c: Food) => density(c) + (c.regions.includes(region) ? 0.03 : 0);
    const candidates = pool
      .filter((c) => c.role === f.role && c.slots.includes(slot) && !used.has(c.id))
      .sort((a, b) => score(b) - score(a));
    const pick =
      candidates[0] ??
      (f.role === "protein" || f.role === "dish"
        ? pool.find((c) => c.role === "protein" && c.slots.includes(slot) && !used.has(c.id))
        : undefined);
    if (pick) {
      used.add(pick.id);
      out.push({ food_id: pick.id, qty: 1 });
    }
  }
  return out;
}

/** Scale protein then carb portions so a meal lands near its slot targets. */
export function fitMeal(
  items: PlanItem[],
  target: { kcal: number; protein: number },
): PlanItem[] {
  const next = items.map((i) => ({ ...i }));
  const proteinIdx = next.findIndex((i) => FOOD_BY_ID[i.food_id]?.role === "protein");
  if (proteinIdx >= 0) {
    const pf = FOOD_BY_ID[next[proteinIdx]!.food_id]!;
    const others = mealMacros(next.filter((_, i) => i !== proteinIdx));
    const need = target.protein - others.protein_g;
    if (pf.p > 0 && need > 0) {
      // Carb-heavy proteins (beans, moi moi) stay at sensible portions.
      const cap = density(pf) < 0.08 ? Math.max(pf.step, Math.floor(1.5 / pf.step) * pf.step) : pf.max;
      // Main meals keep at least one full portion of their protein.
      const floor = pf.step < 1 ? 1 : pf.step;
      next[proteinIdx]!.qty = Math.max(floor, Math.min(cap, snap(need / pf.p, pf)));
    }
  }
  const carbIdx = next.findIndex((i) => FOOD_BY_ID[i.food_id]?.role === "carb");
  if (carbIdx >= 0) {
    const cf = FOOD_BY_ID[next[carbIdx]!.food_id]!;
    const others = mealMacros(next.filter((_, i) => i !== carbIdx));
    const remaining = target.kcal - others.kcal;
    next[carbIdx]!.qty = snap(Math.max(cf.kcal * 0.5, remaining) / cf.kcal, cf);
  }
  return next;
}

const BOOSTERS = ["greek_yogurt", "tuna", "cottage_cheese", "egg", "sardines", "milk", "tofu"];
/** Simple extras to close a calorie gap when portions are maxed out. */
const ADDONS = ["milk", "banana", "groundnuts", "dates", "orange", "boiled_corn"];

function dayTotals(meals: PlannedMeal[]): Macros {
  return meals.reduce((acc, m) => add(acc, mealMacros(m.items)), ZERO);
}

/** Step up lean protein (or add a booster) until the day reaches ~95% of target. */
function topUpProtein(
  meals: PlannedMeal[],
  targets: NutritionTargets,
  prefs: readonly DietPreference[],
) {
  for (let pass = 0; pass < 12; pass++) {
    if (dayTotals(meals).protein_g >= targets.protein_g * 0.93) return;
    let best: PlanItem | null = null;
    let bestScore = 0;
    for (const m of meals) {
      for (const item of m.items) {
        const f = FOOD_BY_ID[item.food_id];
        if (!f || f.role !== "protein") continue;
        // Keep any single protein to a realistic plate (≤2 portions, eggs ≤4).
        const cap = f.step === 1 ? f.max : Math.min(f.max, 2);
        if (item.qty + f.step > cap) continue;
        const d = density(f);
        // Prefer dense sources that haven't been doubled already.
        const score = (d * d) / item.qty;
        if (d >= 0.08 && score > bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }
    if (best) {
      best.qty = Math.round((best.qty + FOOD_BY_ID[best.food_id]!.step) * 100) / 100;
      continue;
    }
    const target = meals.find(
      (m) =>
        (m.slot === "snack" || m.slot === "breakfast") &&
        m.items.length < 5 &&
        !m.items.some((i) => BOOSTERS.includes(i.food_id)),
    );
    const boost = BOOSTERS.map((id) => FOOD_BY_ID[id]!).find(
      (f) => target && f.slots.includes(target.slot) && foodAllowed(f, prefs),
    );
    if (!target || !boost) return;
    target.items.push({ food_id: boost.id, qty: boost.step === 1 ? 2 : 1 });
  }
}

/** Step carbs/fats (largest first when cutting) until kcal is within ±6%. */
function balanceCalories(
  meals: PlannedMeal[],
  targets: NutritionTargets,
  prefs: readonly DietPreference[],
) {
  for (let pass = 0; pass < 40; pass++) {
    const total = dayTotals(meals);
    const diff = total.kcal - targets.kcal;
    if (Math.abs(diff) <= targets.kcal * 0.05) return;
    const up = diff < 0;
    const proteinOk =
      total.protein_g >= targets.protein_g * 0.92 || diff > targets.kcal * 0.1;
    const order: Food["role"][] = up
      ? ["carb", "fruit", "fat", "drink", "protein"]
      : proteinOk
        ? ["carb", "fat", "fruit", "drink", "dish", "protein"]
        : ["carb", "fat", "fruit", "drink", "dish"];
    let changed = false;
    for (const role of order) {
      let pick: PlanItem | null = null;
      let pickKcal = up ? Infinity : -Infinity;
      for (const m of meals) {
        for (const i of m.items) {
          const f = FOOD_BY_ID[i.food_id];
          if (f?.role !== role) continue;
          // Trim mixed protein sources (beans, eggs, oily fish) first; lean
          // ones only once the day is already over its protein target.
          if (
            !up &&
            role === "protein" &&
            density(f) >= 0.1 &&
            total.protein_g < targets.protein_g * 0.92
          )
            continue;
          const nq = up ? i.qty + f.step : i.qty - f.step;
          const floor = role === "protein" && f.step < 1 ? 1 : (f.min ?? f.step);
          if (nq < floor || nq > f.max) continue;
          const k = f.kcal * i.qty;
          if (up ? k < pickKcal : k > pickKcal) {
            pickKcal = k;
            pick = i;
          }
        }
      }
      if (!pick) continue;
      const f = FOOD_BY_ID[pick.food_id]!;
      pick.qty = Math.round((up ? pick.qty + f.step : pick.qty - f.step) * 100) / 100;
      changed = true;
      break;
    }
    if (!changed && up) {
      // Portions maxed: add a simple extra to the lightest meal that lacks one.
      const meal = [...meals]
        .filter((m) => m.items.length < 5)
        .sort((a, b) => mealMacros(a.items).kcal - mealMacros(b.items).kcal)
        .find((m) =>
          ADDONS.some(
            (id) =>
              FOOD_BY_ID[id]!.slots.includes(m.slot) && !m.items.some((i) => i.food_id === id),
          ),
        );
      const addon = meal
        ? ADDONS.map((id) => FOOD_BY_ID[id]!).find(
            (f) =>
              f.slots.includes(meal.slot) &&
              foodAllowed(f, prefs) &&
              !meal.items.some((i) => i.food_id === f.id),
          )
        : undefined;
      if (meal && addon) {
        meal.items.push({ food_id: addon.id, qty: addon.min ?? addon.step });
        changed = true;
      }
    }
    if (!changed) return;
  }
}

/** Nudge a whole day toward protein + calorie targets by stepping portions. */
export function balanceDay(
  day: PlannedDay,
  targets: NutritionTargets,
  prefs: readonly DietPreference[] = [],
): PlannedDay {
  const meals = day.meals.map((m) => ({ ...m, items: m.items.map((i) => ({ ...i })) }));
  for (let round = 0; round < 3; round++) {
    topUpProtein(meals, targets, prefs);
    balanceCalories(meals, targets, prefs);
  }
  return { ...day, meals };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function fatShare(tpl: MealTemplate): number {
  const m = mealMacros(tpl.items.map(([food_id, qty]) => ({ food_id, qty })));
  return m.kcal ? (m.fat_g * 9) / m.kcal : 0;
}

function templatesFor(
  slot: MealSlot,
  region: Region,
  country: string | null,
  prefs: readonly DietPreference[],
  lean = false,
): MealTemplate[] {
  const fits = (tpl: MealTemplate) =>
    !tpl.countries || (country ? tpl.countries.includes(country) : false);
  const allowedCount = (tpl: MealTemplate) =>
    tpl.items.filter(([id]) => {
      const f = FOOD_BY_ID[id];
      return f ? foodAllowed(f, prefs) : false;
    }).length;
  let list = MEAL_TEMPLATES.filter(
    (tpl) => tpl.slot === slot && tpl.regions.includes(region) && fits(tpl),
  );
  if (list.length < 3) {
    list = [...list, ...MEAL_TEMPLATES.filter((tpl) => tpl.slot === slot && tpl.regions.includes("global"))];
  }
  // Prefer templates that need no swaps for the athlete's preferences.
  const clean = list.filter((tpl) => allowedCount(tpl) === tpl.items.length);
  const budget = prefs.includes("budget")
    ? clean.filter((tpl) => tpl.items.every(([id]) => FOOD_BY_ID[id]?.budget || FOOD_BY_ID[id]?.role === "veg"))
    : clean;
  const pick = budget.length >= 3 ? budget : clean.length >= 3 ? clean : list;
  if (!lean) return pick;
  // Fat loss: skip the oiliest combos so protein fits inside the calories.
  const leanList = pick.filter((tpl) => fatShare(tpl) <= 0.35);
  return leanList.length >= 3 ? leanList : pick;
}

/** "Beans, boiled yam & salad" style name from the foods in a meal. */
export function mealNameFromItems(items: PlanItem[]): string {
  const names = items
    .slice(0, 3)
    .map((i) => FOOD_BY_ID[i.food_id]?.name.replace(/\s*\(.*?\)\s*/g, " ").split(/\s*\/\s*/)[0]!.trim())
    .filter(Boolean) as string[];
  if (names.length <= 1) return names[0] ?? "Meal";
  const lower = names.map((n, i) => (i === 0 ? n : n.charAt(0).toLowerCase() + n.slice(1)));
  return `${lower.slice(0, -1).join(", ")} & ${lower[lower.length - 1]}`;
}

/** Default training weekdays (Monday = 0) for N sessions per week. */
export function defaultTrainingDays(daysPerWeek: number | null | undefined): number[] {
  const n = Math.min(7, Math.max(0, Math.round(daysPerWeek ?? 3)));
  const presets: Record<number, number[]> = {
    0: [],
    1: [0],
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 3, 4],
    6: [0, 1, 2, 3, 4, 5],
    7: [0, 1, 2, 3, 4, 5, 6],
  };
  return presets[n] ?? [0, 2, 4];
}

export function slotTarget(slot: MealSlot, targets: NutritionTargets) {
  return {
    kcal: targets.kcal * SLOT_SHARE[slot].kcal,
    protein: targets.protein_g * SLOT_SHARE[slot].protein,
  };
}

const TRAINING_NOTE: Partial<Record<MealSlot, string>> = {
  lunch: "Training day: eat this 1–3 h before your session.",
  snack: "Good straight after training — protein + carbs.",
};

export function planCuratedDays(input: {
  targets: NutritionTargets;
  region: Region;
  country: string | null;
  prefs: readonly DietPreference[];
  trainingDays: number[];
  seed: string;
  lean?: boolean;
}): PlannedDay[] {
  const slotSeeds = MEAL_SLOTS.map((slot) => hashSeed(`${input.seed}:${slot}`));
  return WEEKDAY_LABELS.map((label, dayIdx) => {
    const training = input.trainingDays.includes(dayIdx);
    const meals: PlannedMeal[] = MEAL_SLOTS.map((slot, slotIdx) => {
      const options = templatesFor(slot, input.region, input.country, input.prefs, input.lean);
      // Consecutive templates per slot → no repeats within the week when ≥7 options.
      const tpl = options[(slotSeeds[slotIdx]! + dayIdx) % options.length]!;
      const base = substituteItems(
        tpl.items.map(([food_id, qty]) => ({ food_id, qty })),
        input.region,
        input.prefs,
        slot,
      );
      const swapped = base.some((i, n) => i.food_id !== tpl.items[n]?.[0]);
      return {
        slot,
        name: swapped ? mealNameFromItems(base) : tpl.name,
        items: fitMeal(base, slotTarget(slot, input.targets)),
        note: training ? TRAINING_NOTE[slot] : undefined,
      };
    });
    return balanceDay({ label, training, meals }, input.targets, input.prefs);
  });
}

export function resolveDays(days: PlannedDay[]): ResolvedDay[] {
  return days.map((d) => {
    const meals: ResolvedMeal[] = d.meals.map((m) => ({
      slot: m.slot,
      name: m.name || MEAL_SLOT_LABELS[m.slot],
      items: m.items.map(formatItem),
      note: m.note,
      macros: roundMacros(mealMacros(m.items)),
    }));
    const totals = roundMacros(
      d.meals.reduce((acc, m) => add(acc, mealMacros(m.items)), ZERO),
    );
    return { label: d.label, training: d.training, meals, totals };
  });
}

export function shoppingList(days: PlannedDay[]): string[] {
  const counts = new Map<string, number>();
  for (const d of days)
    for (const m of d.meals)
      for (const i of m.items) counts.set(i.food_id, (counts.get(i.food_id) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([id]) => FOOD_BY_ID[id]?.name.replace(/\s*\(.*?\)\s*/g, " ").trim() ?? id);
}

export function nutritionTips(input: {
  targets: NutritionTargets;
  profile: NutritionProfile;
  region: Region;
}): string[] {
  const { targets, profile } = input;
  const weight = profile.weight_kg ?? 70;
  const perMeal = Math.round(Math.min(40, Math.max(20, weight * 0.4)));
  const tips = [
    `Spread protein across the day — about ${perMeal} g per main meal, every 3–4 hours.`,
    `Drink about ${targets.water_l} L of water a day, a bit more on training days and in hot weather.`,
    "On training days, eat a carb + protein meal 1–3 hours before, and protein within about 2 hours after.",
  ];
  if (profile.goal === "fat_loss") {
    tips.push("Go easy on cooking oil — 1 tablespoon is about 120 kcal. Fill half your plate with vegetables.");
    tips.push("Aim to lose about 0.5–1% of your body weight per week. Faster usually costs muscle.");
  } else if (profile.goal === "muscle" || profile.goal === "strength") {
    tips.push("Aim to gain about 0.25–0.5% of body weight per week. If the scale doesn't move in 2–3 weeks, add a snack.");
  } else {
    tips.push("Keep meals regular and build each plate around a protein, a carb and some vegetables.");
  }
  if (input.region === "west_africa") {
    tips.push("Swallows (eba, amala, pounded yam) are carb-dense — keep to the portion shown and load up on the soup's protein.");
  }
  tips.push("Weigh yourself 2–3 mornings a week. If progress stalls for 2 weeks, adjust by 100–200 kcal a day.");
  tips.push("General guidance, not medical advice — check with a doctor if you have a health condition, are pregnant or under 18.");
  return tips;
}

export function goalNoteFor(profile: NutritionProfile, targets: NutritionTargets): string {
  const goal = profile.goal ? goalLabel(profile.goal) : "General fitness";
  const adj = targets.adjustment_kcal;
  const change =
    adj < 0 ? `${Math.abs(adj)} kcal under maintenance` : adj > 0 ? `${adj} kcal over maintenance` : "at maintenance";
  return `${goal} · ${countryLabel(profile.country_code)} — ${change}, ${targets.protein_g} g protein a day.`;
}

export function buildCuratedPlan(input: {
  profile: NutritionProfile;
  preferences?: DietPreference[];
  trainingDays?: number[];
  seed?: string;
}): ResolvedPlan & { planned: PlannedDay[] } {
  const prefs = input.preferences ?? [];
  const targets = computeNutritionTargets(input.profile);
  const region = regionForCountry(input.profile.country_code);
  const country = input.profile.country_code?.toUpperCase() ?? null;
  const trainingDays = input.trainingDays ?? defaultTrainingDays(input.profile.days_per_week);
  const planned = planCuratedDays({
    targets,
    region,
    country,
    prefs,
    trainingDays,
    seed: input.seed ?? "base",
    lean: input.profile.goal === "fat_loss",
  });
  return {
    source: "curated",
    title: `Weekly diet · ${countryLabel(input.profile.country_code)}`,
    goalNote: goalNoteFor(input.profile, targets),
    targets,
    days: resolveDays(planned),
    tips: nutritionTips({ targets, profile: input.profile, region }),
    shoppingNotes: shoppingList(planned),
    preferences: prefs,
    planned,
  };
}
