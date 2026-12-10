import { z } from "zod";
import { isOllamaConfigured } from "@/lib/env.server";
import { ollamaChatJson } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { buildTrainingMessages, extractJson, validateAiProgram } from "@/lib/training/ai-plan";
import { buildCuratedProgram } from "@/lib/training/generator";
import { toTrainingProfile, trainingProfileSchema } from "@/lib/training/schema";

export const maxDuration = 120;

const bodySchema = z.object({
  profile: trainingProfileSchema,
  request: z.string().max(300).optional(),
  seed: z.string().max(64).optional(),
  /** Skip the AI and return the curated program only. */
  curatedOnly: z.boolean().optional(),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`training:${ip}`, 6, 60_000);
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

  const profile = toTrainingProfile(body.profile);
  const seed = body.seed ?? `${Date.now()}`;
  const curated = () => buildCuratedProgram({ profile, seed });

  if (body.curatedOnly || !isOllamaConfigured()) {
    return Response.json({ program: curated() });
  }

  try {
    const raw = await ollamaChatJson(
      buildTrainingMessages({ profile, request: body.request?.trim() || undefined }),
      { temperature: 0.5, numPredict: 8192 },
    );
    let json: unknown;
    try {
      json = extractJson(raw);
    } catch {
      console.warn(
        "[training] AI reply had no JSON:",
        raw.length,
        raw.slice(0, 1800),
        "…",
        raw.slice(-600),
      );
      return Response.json({ program: curated() });
    }
    const validated = validateAiProgram({ json, profile, seed });
    if (!validated) {
      console.warn("[training] AI program failed validation — using curated:", raw.slice(0, 300));
      return Response.json({ program: curated() });
    }
    const { replacedDays, swaps, ...program } = validated;
    if (replacedDays || swaps) {
      console.info(`[training] AI program ok · ${replacedDays} day(s) from curated · ${swaps} swap(s)`);
    }
    return Response.json({ program });
  } catch (err) {
    console.warn("[training] AI planning failed — using curated", err instanceof Error ? err.message : err);
    return Response.json({ program: curated() });
  }
}
