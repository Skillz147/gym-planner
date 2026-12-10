import { describe, expect, it } from "vitest";
import { buildCuratedPlan, computeNutritionTargets, FOOD_BY_ID } from "./index";
import { MEAL_TEMPLATES } from "./templates";
import { validateAiPlan } from "./ai-plan";
import type { NutritionProfile } from "./types";

const base: NutritionProfile = {
  goal: "muscle",
  experience_level: "beginner",
  days_per_week: 3,
  session_length_minutes: 60,
  height_cm: 178,
  weight_kg: 72,
  age_years: 28,
  sex: "male",
  country_code: "NG",
};

describe("targets", () => {
  it("uses Mifflin-St Jeor and protein 1.6–2.2 g/kg", () => {
    const t = computeNutritionTargets(base);
    // 10*72 + 6.25*178 - 5*28 + 5 = 1697.5
    expect(t.bmr).toBe(1700);
    expect(t.protein_g / 72).toBeGreaterThanOrEqual(1.6);
    expect(t.protein_g / 72).toBeLessThanOrEqual(2.2);
    expect(t.kcal).toBeGreaterThan(t.tdee);
  });
  it("puts fat loss in a capped deficit above floors", () => {
    const t = computeNutritionTargets({ ...base, goal: "fat_loss", sex: "female", weight_kg: 60, height_cm: 160 });
    expect(t.adjustment_kcal).toBeLessThan(0);
    expect(t.adjustment_kcal).toBeGreaterThanOrEqual(-500);
    expect(t.kcal).toBeGreaterThanOrEqual(1200);
  });
});

describe("templates", () => {
  it("only reference known foods", () => {
    for (const tpl of MEAL_TEMPLATES)
      for (const [id] of tpl.items) expect(FOOD_BY_ID[id], `${tpl.name}:${id}`).toBeTruthy();
  });
});

describe("curated plan", () => {
  const cases: [string, Partial<NutritionProfile>, string[]][] = [
    ["NG muscle", {}, []],
    ["NG fat loss female", { goal: "fat_loss", sex: "female", weight_kg: 68, height_cm: 163 }, []],
    ["NG vegetarian", {}, ["vegetarian"]],
    ["GH budget", { country_code: "GH" }, ["budget"]],
    ["KE", { country_code: "KE", goal: "general_fitness" }, ["no_dairy"]],
    ["IN veg", { country_code: "IN" }, ["vegetarian"]],
    ["US", { country_code: "US", weight_kg: 90, height_cm: 185 }, []],
    ["PH", { country_code: "PH" }, []],
    ["AE", { country_code: "AE" }, ["no_pork"]],
    ["ZA no pork", { country_code: "ZA" }, ["no_pork"]],
    ["no metrics", { weight_kg: null, height_cm: null, age_years: null, sex: null, country_code: null }, []],
  ];
  for (const [name, patch, prefs] of cases) {
    it(`${name} hits targets`, () => {
      const plan = buildCuratedPlan({
        profile: { ...base, ...patch },
        preferences: prefs as never,
        seed: name,
      });
      expect(plan.days).toHaveLength(7);
      for (const d of plan.days) {
        const err = Math.abs(d.totals.kcal - plan.targets.kcal) / plan.targets.kcal;
        expect(err, `${name} ${d.label} ${d.totals.kcal} vs ${plan.targets.kcal}`).toBeLessThanOrEqual(0.12);
        expect(d.totals.protein_g, `${name} ${d.label} protein`).toBeGreaterThanOrEqual(plan.targets.protein_g * 0.75);
      }
      if (prefs.includes("vegetarian")) {
        for (const d of plan.planned)
          for (const m of d.meals)
            for (const i of m.items) {
              const f = FOOD_BY_ID[i.food_id]!;
              expect(f.meat || f.fish, `${name}: ${f.id}`).toBeFalsy();
            }
      }
    });
  }
});

describe("ai validation", () => {
  it("accepts a sane plan and recomputes macros", () => {
    const targets = computeNutritionTargets(base);
    const day = (name: string) => ({
      day: name,
      meals: [
        { slot: "breakfast", name: "Oats & eggs", items: [{ id: "oats", qty: 1.5 }, { id: "egg", qty: 3 }] },
        { slot: "lunch", name: "Jollof & chicken", items: [{ id: "jollof_rice", qty: 2 }, { id: "chicken_breast", qty: 1 }, { id: "salad", qty: 1 }] },
        { slot: "dinner", name: "Eba & egusi", items: [{ id: "eba", qty: 1 }, { id: "egusi_soup", qty: 1 }, { id: "tilapia", qty: 1 }] },
        { slot: "snack", name: "Groundnuts", items: [{ id: "groundnuts", qty: 1 }, { id: "banana", qty: 1 }, { id: "made_up", qty: 1 }] },
      ],
    });
    const json = { title: "Test", days: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(day), tips: ["Eat well"] };
    const res = validateAiPlan({ json, profile: base, targets, preferences: [], trainingDays: [0, 2, 4], seed: "x" });
    expect(res).not.toBeNull();
    expect(res!.source).toBe("ai");
    for (const d of res!.days) expect(Math.abs(d.totals.kcal - targets.kcal) / targets.kcal).toBeLessThanOrEqual(0.12);
  });
  it("rejects garbage", () => {
    const targets = computeNutritionTargets(base);
    expect(validateAiPlan({ json: { days: [] }, profile: base, targets, preferences: [], trainingDays: [], seed: "x" })).toBeNull();
  });
});
