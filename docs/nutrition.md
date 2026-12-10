# Nutrition planner — rules and sources

The diet feature lives in `src/lib/nutrition/`:

| File | What it does |
| --- | --- |
| `targets.ts` | Daily calories, protein/carbs/fat, fibre and water from the profile |
| `foods.ts` | Curated food guide (~100 foods) with macros per realistic portion, tagged by region, meal slot and diet flags |
| `templates.ts` | Realistic local meal combinations per region (West, East, Southern Africa, South Asia, Southeast Asia, Middle East, global) |
| `generator.ts` | Deterministic planner: picks templates, swaps foods for preferences, scales portions to hit targets (offline / fallback plan) |
| `ai-plan.ts` | Prompt + strict validation for coach-planned weeks — the model may only pick food ids from the guide; macros are recomputed on the server, portions re-fitted, and bad days replaced with curated ones |
| `guidance.ts` | The rules below, shared by the planner prompt and the chat coach |
| `client.ts` | Browser helper that requests a plan from `/api/diet/plan` and caches it in the on-device store |

`POST /api/diet/plan` always returns a valid plan: coach-planned when the AI
service is reachable and its answer passes validation, otherwise the curated
plan. Plans are cached per ISO week in the local store and rebuild when the
week, goal, body stats, training days, country or diet filters change.

## Rules

1. **Resting energy** — Mifflin-St Jeor: `10·kg + 6.25·cm − 5·age + 5` (men) / `− 161` (women); midpoint (−78) when sex is not given.
2. **Activity** — ×1.2 (no training), ×1.375 (1–3 sessions/week), ×1.55 (4–5), ×1.725 (6–7).
3. **Fat loss** — 20% deficit, capped at 500 kcal/day (≈0.5–1% body weight per week). Never below BMR or 1200 kcal (women) / 1500 kcal (men).
4. **Muscle gain** — ~10% surplus, ≤400 kcal/day (≈0.25–0.5% body weight per week for novices). Strength: ~5%, ≤250 kcal.
5. **Protein** — 1.6 g/kg (general), 1.8 g/kg (muscle, strength, beginner fat loss), 2.0 g/kg (trained fat loss). Above BMI 30, protein uses a reference weight at BMI 27. Spread over 3–5 meals at ~0.4 g/kg (20–40 g) every 3–4 h.
6. **Fat** — 27–28% of energy, never under 0.6 g/kg. **Carbs** fill the remainder (min 80 g).
7. **Fibre** — 14 g per 1000 kcal. **Water** — ~35 ml/kg + ~0.5 L per training hour, floor 2.0 L (women) / 2.5 L (men).
8. **Timing** — carb + protein meal 1–3 h before training, protein + carbs within ~2 h after; total daily intake matters most.
9. **Beginner-safe** — whole foods first, no supplements required, no crash diets; general guidance, not medical advice.

## Sources

- Mifflin MD, St Jeor ST, et al. *A new predictive equation for resting energy expenditure in healthy individuals.* Am J Clin Nutr. 1990;51(2):241–247.
- Frankenfield D, et al. *Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review.* J Am Diet Assoc. 2005;105(5):775–789 (Mifflin-St Jeor most accurate).
- Jäger R, Kerksick CM, et al. *International Society of Sports Nutrition Position Stand: protein and exercise.* JISSN. 2017;14:20. https://doi.org/10.1186/s12970-017-0177-8
- Kerksick CM, et al. *ISSN position stand: nutrient timing.* JISSN. 2017;14:33. https://doi.org/10.1186/s12970-017-0189-4
- Morton RW, et al. *A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength.* Br J Sports Med. 2018;52(6):376–384. https://bjsm.bmj.com/content/52/6/376
- Helms ER, Aragon AA, Fitschen PJ. *Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation.* JISSN. 2014;11:20.
- Iraki J, et al. *Nutrition Recommendations for Bodybuilders in the Off-Season: A Narrative Review.* Sports. 2019;7(7):154. https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710/
- Slater GJ, et al. *Is an Energy Surplus Required to Maximize Skeletal Muscle Hypertrophy Associated With Resistance Training?* Front Nutr. 2019;6:131.
- Thomas DT, Erdman KA, Burke LM. *ACSM / Academy of Nutrition and Dietetics / Dietitians of Canada joint position: Nutrition and Athletic Performance.* Med Sci Sports Exerc. 2016;48(3):543–568.
- EFSA Panel on Dietetic Products. *Scientific Opinion on Dietary Reference Values for water.* EFSA Journal. 2010;8(3):1459.
- U.S. Dietary Guidelines for Americans 2020–2025 (fibre 14 g/1000 kcal).
- Vincent A, et al. *FAO/INFOODS Food Composition Table for Western Africa (2019).* FAO, Rome, 2020. https://www.fao.org/fileadmin/user_upload/faoweb/2020/WAFCT_2019.xlsx
- Sanusi RA, et al. *Nigerian Food Composition Table.* University of Ibadan / Nutrition Society of Nigeria, 2017.
- USDA FoodData Central (SR Legacy / FNDDS) for international staples. https://fdc.nal.usda.gov/

Portion macros are rounded and cooking oil varies a lot in home cooking
(1 tbsp palm/groundnut oil ≈ 120 kcal), so treat values as ±15% guides.
