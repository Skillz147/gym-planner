import { z } from "zod";
import { isOllamaConfigured } from "@/lib/env.server";
import { ollamaChatJson } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { buildDietMessages, extractJson, validateAiPlan } from "@/lib/nutrition/ai-plan";
import { buildCuratedPlan, defaultTrainingDays } from "@/lib/nutrition/generator";
import { computeNutritionTargets } from "@/lib/nutrition/targets";
import { DIET_PREFERENCES, type NutritionProfile } from "@/lib/nutrition/types";

export const maxDuration = 120;

const bodySchema = z.object({
  profile: z.object({
    goal: z.enum(["general_fitness", "fat_loss", "muscle", "strength"]).nullable().optional(),
    experience_level: z.enum(["beginner", "intermediate", "advanced"]).nullable().optional(),
    days_per_week: z.number().int().min(0).max(7).nullable().optional(),
    session_length_minutes: z.number().int().min(10).max(240).nullable().optional(),
    height_cm: z.number().min(90).max(250).nullable().optional(),
    weight_kg: z.number().min(25).max(300).nullable().optional(),
    age_years: z.number().int().min(10).max(100).nullable().optional(),
    sex: z.enum(["female", "male", "unspecified"]).nullable().optional(),
    country_code: z.string().max(8).nullable().optional(),
  }),
  preferences: z.array(z.enum(DIET_PREFERENCES)).max(4).optional(),
  trainingDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  request: z.string().max(300).optional(),
  seed: z.string().max(64).optional(),
  /** Skip the AI and return the curated plan only. */
  curatedOnly: z.boolean().optional(),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`diet:${ip}`, 6, 60_000);
  if (!limited.ok) {
    return Response.json(
      { error: "Too many requests. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const profile: NutritionProfile = {
    goal: body.profile.goal ?? null,
    experience_level: body.profile.experience_level ?? null,
    days_per_week: body.profile.days_per_week ?? null,
    session_length_minutes: body.profile.session_length_minutes ?? null,
    height_cm: body.profile.height_cm ?? null,
    weight_kg: body.profile.weight_kg ?? null,
    age_years: body.profile.age_years ?? null,
    sex: body.profile.sex ?? null,
    country_code: body.profile.country_code?.toUpperCase() ?? null,
  };
  const preferences = [...new Set(body.preferences ?? [])];
  const trainingDays = body.trainingDays?.length
    ? [...new Set(body.trainingDays)].sort()
    : defaultTrainingDays(profile.days_per_week);
  const seed = body.seed ?? `${Date.now()}`;
  const targets = computeNutritionTargets(profile);

  const curated = () => {
    const { planned: _planned, ...plan } = buildCuratedPlan({
      profile,
      preferences,
      trainingDays,
      seed,
    });
    void _planned;
    return plan;
  };

  if (body.curatedOnly || !isOllamaConfigured()) {
    return Response.json({ plan: curated() });
  }

  try {
    const messages = buildDietMessages({
      profile,
      targets,
      preferences,
      trainingDays,
      request: body.request?.trim() || undefined,
    });
    const raw = await ollamaChatJson(messages);
    let json: unknown;
    try {
      json = extractJson(raw);
    } catch {
      console.warn("[diet] AI reply had no JSON:", raw.slice(0, 300));
      return Response.json({ plan: curated() });
    }
    const validated = validateAiPlan({
      json,
      profile,
      targets,
      preferences,
      trainingDays,
      seed,
    });
    if (!validated) {
      console.warn("[diet] AI plan failed validation — using curated plan:", raw.slice(0, 300));
      return Response.json({ plan: curated() });
    }
    const { replacedDays, ...plan } = validated;
    if (replacedDays) console.info(`[diet] AI plan ok, ${replacedDays} day(s) filled from curated`);
    return Response.json({ plan });
  } catch (err) {
    console.warn("[diet] AI planning failed — using curated plan", err instanceof Error ? err.message : err);
    return Response.json({ plan: curated() });
  }
}
