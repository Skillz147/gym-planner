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
    const messages = buildTrainingMessages({ profile, request: body.request?.trim() || undefined });
    // Two tries: long JSON programs occasionally come back malformed.
    for (let attempt = 1; attempt <= 2; attempt++) {
      const raw = await ollamaChatJson(messages, {
        temperature: attempt === 1 ? 0.5 : 0.3,
        numPredict: 8192,
      });
      let json: unknown;
      try {
        json = extractJson(raw);
      } catch {
        console.warn(
          `[training] attempt ${attempt}: AI reply had no usable JSON:`,
          raw.length,
          raw.slice(0, 600),
          "…",
          raw.slice(-300),
        );
        continue;
      }
      const validated = validateAiProgram({ json, profile, seed });
      if (!validated) {
        console.warn(`[training] attempt ${attempt}: AI program failed validation:`, raw.slice(0, 300));
        continue;
      }
      const { replacedDays, swaps, ...program } = validated;
      console.info(
        `[training] AI program ok (attempt ${attempt}) · ${replacedDays} day(s) from curated · ${swaps} swap(s)`,
      );
      return Response.json({ program });
    }
    return Response.json({ program: curated() });
  } catch (err) {
    console.warn("[training] AI planning failed — using curated", err instanceof Error ? err.message : err);
    return Response.json({ program: curated() });
  }
}
