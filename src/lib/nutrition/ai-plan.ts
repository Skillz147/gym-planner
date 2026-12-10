/**
 * AI diet planning helpers: prompt construction + strict validation that maps
 * the model's picks back onto the curated food guide (macros are always
 * computed here, never trusted from the model).
 */
import { z } from "zod";
import { FOOD_BY_ID, foodAllowed, foodsFor, regionForCountry } from "./foods";
import {
  balanceDay,
  buildCuratedPlan,
  fitMeal,
  goalNoteFor,
  mealNameFromItems,
  mealMacros,
  nutritionTips,
  resolveDays,
  shoppingList,
  slotTarget,
  substituteItems,
} from "./generator";
import { NUTRITION_RULES } from "./guidance";
import {
  MEAL_SLOTS,
  WEEKDAY_LABELS,
  type DietPreference,
  type MealSlot,
  type NutritionProfile,
  type NutritionTargets,
  type PlanItem,
  type PlannedDay,
  type ResolvedPlan,
} from "./types";
import { countryLabel } from "@/lib/countries";

export const aiPlanSchema = z.object({
  title: z.string().max(80).optional(),
  days: z
    .array(
      z.object({
        day: z.string().max(20).optional(),
        meals: z
          .array(
            z.object({
              slot: z.string(),
              name: z.string().max(80).optional(),
              note: z.string().max(160).optional(),
              items: z
                .array(
                  z.object({
                    id: z.string().max(40),
                    qty: z.coerce.number().positive().max(6),
                  }),
                )
                .max(8),
            }),
          )
          .min(2)
          .max(6),
      }),
    )
    .min(5)
    .max(7),
  tips: z.array(z.string().max(220)).max(6).optional(),
});

export type AiPlanJson = z.infer<typeof aiPlanSchema>;

function foodGuideSlice(country: string | null, prefs: readonly DietPreference[]): string {
  const region = regionForCountry(country);
  const pool = foodsFor(region, prefs);
  const regional = pool.filter((f) => f.regions.includes(region));
  const global = pool.filter((f) => !f.regions.includes(region));
  const line = (f: (typeof pool)[number]) =>
    `${f.id} | ${f.name} | 1 = ${f.portion.amount} ${f.portion.unit} (~${f.portion.grams} g) | ${f.kcal} kcal P${f.p} C${f.c} F${f.f} | ${f.slots.join("/")}${f.budget ? " | budget" : ""}`;
  if (region === "global") return pool.slice(0, 80).map(line).join("\n");
  return [
    "LOCAL FOODS (build most meals from these):",
    ...regional.map(line),
    "STAPLES (eggs, rice, fruit, etc. — fine anywhere; use imported items like quinoa, pasta, almonds or salmon rarely):",
    ...global.slice(0, Math.max(0, 80 - regional.length)).map(line),
  ].join("\n");
}

export function buildDietMessages(input: {
  profile: NutritionProfile;
  targets: NutritionTargets;
  preferences: DietPreference[];
  trainingDays: number[];
  request?: string;
}): { role: "system" | "user"; content: string }[] {
  const { profile, targets } = input;
  const training = input.trainingDays.map((d) => WEEKDAY_LABELS[d]).join(", ") || "none set";
  const perSlot = MEAL_SLOTS.map((s) => {
    const t = slotTarget(s, targets);
    return `${s}: ~${Math.round(t.kcal)} kcal, ~${Math.round(t.protein)} g protein`;
  }).join("; ");

  const system = [
    "You are a sports dietitian planning a week of meals for a gym beginner-to-intermediate.",
    "Rules you must follow:",
    ...NUTRITION_RULES.map((r) => `- ${r}`),
    "- Use ONLY food ids from the FOOD GUIDE. qty is a multiple of that food's portion (0.5 steps; whole numbers for eggs, wraps, balls, tins, chapati).",
    "- Every day needs breakfast, lunch, dinner and snack. Each meal: one protein source, a sensible carb, and vegetables/fruit where it fits.",
    "- Hit each day's calories within ±7% and protein at or above target. Vary meals across the week (no identical lunch two days in a row).",
    "- Keep it to realistic local meals people actually eat together — at least 3 of the 4 meals each day should be familiar local dishes. Short friendly meal names (no brand names, no supplements).",
    "- Respond with JSON only, matching this shape exactly:",
    '{"title":"string","days":[{"day":"Monday","meals":[{"slot":"breakfast|lunch|dinner|snack","name":"string","note":"optional short tip","items":[{"id":"food_id","qty":1}]}]}],"tips":["3-5 short practical tips"]}',
  ].join("\n");

  const user = [
    `Country: ${countryLabel(profile.country_code)} (${profile.country_code ?? "unknown"})`,
    `Goal: ${profile.goal ?? "general_fitness"}; experience: ${profile.experience_level ?? "beginner"}`,
    `Body: ${profile.weight_kg ?? "?"} kg, ${profile.height_cm ?? "?"} cm, ${profile.age_years ?? "?"} y, sex ${profile.sex ?? "unspecified"}`,
    `Training days: ${training} (${profile.days_per_week ?? 3}/week, ~${profile.session_length_minutes ?? 45} min)`,
    `Diet preferences: ${input.preferences.length ? input.preferences.join(", ") : "none"}`,
    `DAILY TARGETS: ${targets.kcal} kcal · protein ${targets.protein_g} g · carbs ${targets.carbs_g} g · fat ${targets.fat_g} g · fibre ${targets.fiber_g} g · water ${targets.water_l} L`,
    `Per-meal guide: ${perSlot}`,
    input.request ? `Athlete's request: ${input.request}` : "",
    "",
    "FOOD GUIDE (id | name | portion | macros per portion | meal slots):",
    foodGuideSlice(profile.country_code, input.preferences),
    "",
    "Return the 7-day plan (Monday to Sunday) as JSON now.",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

/** Pull the first JSON object out of a model reply. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no json");
  return JSON.parse(text.slice(start, end + 1));
}

function normaliseSlot(s: string): MealSlot | null {
  const v = s.toLowerCase();
  if (v.startsWith("break")) return "breakfast";
  if (v.startsWith("lunch")) return "lunch";
  if (v.startsWith("dinner") || v.startsWith("supper")) return "dinner";
  if (v.startsWith("snack")) return "snack";
  return null;
}

/**
 * Validate an AI plan against the food guide + targets. Unknown foods are
 * dropped, forbidden foods swapped, portions snapped, and any day that can't
 * be fitted is replaced with the curated day. Returns null if the AI plan is
 * unusable overall (more than 2 replaced days).
 */
export function validateAiPlan(input: {
  json: unknown;
  profile: NutritionProfile;
  targets: NutritionTargets;
  preferences: DietPreference[];
  trainingDays: number[];
  seed: string;
}): (ResolvedPlan & { replacedDays: number }) | null {
  const parsed = aiPlanSchema.safeParse(input.json);
  if (!parsed.success) return null;
  const region = regionForCountry(input.profile.country_code);
  const curated = buildCuratedPlan({
    profile: input.profile,
    preferences: input.preferences,
    trainingDays: input.trainingDays,
    seed: input.seed,
  });

  let replaced = 0;
  const days: PlannedDay[] = WEEKDAY_LABELS.map((label, idx) => {
    const training = input.trainingDays.includes(idx);
    const src =
      parsed.data.days.find((d) => d.day?.toLowerCase().startsWith(label.slice(0, 3).toLowerCase())) ??
      parsed.data.days[idx];
    const fallbackDay = curated.planned[idx]!;
    if (!src) {
      replaced++;
      return fallbackDay;
    }
    const meals = MEAL_SLOTS.map((slot) => {
      const m = src.meals.find((x) => normaliseSlot(x.slot) === slot);
      const fb = fallbackDay.meals.find((x) => x.slot === slot)!;
      if (!m) return fb;
      const known: PlanItem[] = m.items
        .filter((i) => FOOD_BY_ID[i.id])
        .map((i) => {
          const f = FOOD_BY_ID[i.id]!;
          const step = f.step || 0.5;
          const qty = Math.min(f.max, Math.max(step, Math.round(i.qty / step) * step));
          return { food_id: i.id, qty };
        });
      const safe = substituteItems(known, region, input.preferences, slot).filter((i) =>
        foodAllowed(FOOD_BY_ID[i.food_id]!, input.preferences),
      );
      if (!safe.length) return fb;
      const swapped = safe.some((i, n) => i.food_id !== known[n]?.food_id);
      return {
        slot,
        name: swapped ? mealNameFromItems(safe) : m.name?.trim() || fb.name,
        items: safe,
        note: m.note?.trim() || fb.note,
      };
    });
    let day: PlannedDay = { label, training, meals };
    day = balanceDay(day, input.targets, input.preferences);
    const totals = day.meals.reduce(
      (acc, m) => {
        const mm = mealMacros(m.items);
        return { kcal: acc.kcal + mm.kcal, p: acc.p + mm.protein_g };
      },
      { kcal: 0, p: 0 },
    );
    const kcalOk = Math.abs(totals.kcal - input.targets.kcal) <= input.targets.kcal * 0.1;
    const proteinOk = totals.p >= input.targets.protein_g * 0.85;
    if (!kcalOk || !proteinOk) {
      // Re-fit portions meal by meal, then re-check.
      const refit: PlannedDay = balanceDay(
        {
          ...day,
          meals: day.meals.map((m) => ({ ...m, items: fitMeal(m.items, slotTarget(m.slot, input.targets)) })),
        },
        input.targets,
        input.preferences,
      );
      const t2 = refit.meals.reduce(
        (acc, m) => {
          const mm = mealMacros(m.items);
          return { kcal: acc.kcal + mm.kcal, p: acc.p + mm.protein_g };
        },
        { kcal: 0, p: 0 },
      );
      if (
        Math.abs(t2.kcal - input.targets.kcal) <= input.targets.kcal * 0.12 &&
        t2.p >= input.targets.protein_g * 0.8
      ) {
        return refit;
      }
      replaced++;
      return fallbackDay;
    }
    return day;
  });

  if (replaced > 2) return null;

  const aiTips = (parsed.data.tips ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 3);
  const aiText = aiTips.join(" ").toLowerCase();
  const topics: [RegExp, RegExp][] = [
    [/water/i, /water|hydrat/],
    [/before, and protein within/i, /before training|pre-?workout|1–3\s*h/],
    [/spread protein/i, /every 3–4|spread|per meal/],
  ];
  const curatedTips = nutritionTips({ targets: input.targets, profile: input.profile, region }).filter(
    (tip) => !topics.some(([mine, theirs]) => mine.test(tip) && theirs.test(aiText)),
  );
  const tips = [...aiTips, ...curatedTips].slice(0, 10);

  return {
    source: "ai",
    title: parsed.data.title?.trim() || curated.title,
    goalNote: goalNoteFor(input.profile, input.targets),
    targets: input.targets,
    days: resolveDays(days),
    tips,
    shoppingNotes: shoppingList(days),
    preferences: input.preferences,
    replacedDays: replaced,
  };
}
