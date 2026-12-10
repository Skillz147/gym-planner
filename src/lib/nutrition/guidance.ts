/**
 * Research-backed nutrition rules shared by the diet planner prompt and the
 * buddy chat. Sources: docs/nutrition.md.
 */
export const NUTRITION_RULES = [
  "Energy: maintenance = Mifflin-St Jeor BMR × activity (1.375 for 1–3 sessions/week, 1.55 for 4–5, 1.725 for 6–7).",
  "Fat loss: ~20% deficit (max 500 kcal/day) → about 0.5–1% body weight per week. Never below BMR or 1200 kcal (women) / 1500 kcal (men).",
  "Muscle gain: small surplus (~5–10%, ≤400 kcal/day) → about 0.25–0.5% body weight per week for beginners.",
  "Protein: 1.6–2.2 g/kg/day (2.0+ g/kg in a deficit). 20–40 g (≈0.4 g/kg) per meal, every 3–4 h, 3–5 meals.",
  "Fat: 25–30% of calories, never under ~0.6 g/kg. Carbs fill the rest — more on training days and around sessions.",
  "Fibre: ~14 g per 1000 kcal (beans, vegetables, fruit, whole grains). Water: ~35 ml/kg plus ~0.5 L per hour of training.",
  "Timing: carb + protein meal 1–3 h before training; protein + carbs within ~2 h after. Total daily intake matters most.",
  "Beginner-safe: whole foods first, no crash diets, no supplements required. Not medical advice — refer to a doctor for conditions, pregnancy or under-18s.",
  "Local food first: build meals from staples the person can buy in their country; keep portions realistic (one swallow wrap, 1–1½ cups rice).",
];

/** Added to the buddy chat system prompt so diet answers are grounded. */
export const NUTRITION_COACHING = `
NUTRITION COACHING (evidence-based — follow these numbers):
${NUTRITION_RULES.map((r) => `- ${r}`).join("\n")}
- CONTEXT.nutritionTargets holds this person's computed daily targets (kcal, protein/carbs/fat grams, water). Quote and use them; don't invent different numbers.
- CONTEXT.dietPlan is the current week's plan. Answer questions about it (what to eat today, swaps, portions) using it.
- Swaps: replace like-for-like (protein for protein, carb for carb) with similar calories, e.g. 1 wrap eba ≈ 1½ cups rice ≈ 2 slices yam ≈ 1 plantain + ½ cup beans.
- When they want a new week, different foods, or a preference change (vegetarian, no pork, no dairy, budget), use regenerate_diet with a short request note — the app rebuilds a full macro-checked week from the curated food guide.
- Use set_diet_plan only for small custom plans they dictate themselves.
`.trim();
