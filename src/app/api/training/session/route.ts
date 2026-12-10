import { z } from "zod";
import { isOllamaConfigured } from "@/lib/env.server";
import { ollamaChatJson } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { extractJson } from "@/lib/training/ai-plan";
import {
  buildQuickSession,
  buildQuickSessionMessages,
  normalizeQuickFocus,
  validateAiQuickSession,
} from "@/lib/training/quick-session";
import { toTrainingProfile, trainingProfileSchema } from "@/lib/training/schema";
import { EQUIPMENT_ACCESS, QUICK_FOCUS, type QuickSessionRequest } from "@/lib/training/types";

export const maxDuration = 90;

const MUSCLES = ["quads", "glutes", "hamstrings", "calves", "chest", "back", "shoulders", "biceps", "triceps", "core"] as const;

const bodySchema = z.object({
  profile: trainingProfileSchema,
  request: z.object({
    focus: z.array(z.enum(QUICK_FOCUS)).min(1).max(8),
    minutes: z.number().int().min(10).max(180),
    equipment_access: z.enum(EQUIPMENT_ACCESS).nullable().optional(),
    training_location: z.enum(["gym", "home"]).nullable().optional(),
    partner: z.boolean().optional(),
    note: z.string().max(300).optional(),
    equipment_tags: z.array(z.string().max(32)).max(40).optional(),
    place_name: z.string().max(60).nullable().optional(),
  }),
  fatigue: z
    .array(z.object({ muscle: z.enum(MUSCLES), sets: z.number(), hours_ago: z.number() }))
    .max(10)
    .optional(),
  known: z.array(z.string().max(64)).max(60).optional(),
  /** Skip the AI (rules session only). */
  rulesOnly: z.boolean().optional(),
});

/** One on-demand workout for the muscles + time the athlete picked. */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`training-session:${ip}`, 8, 60_000);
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
  const req: QuickSessionRequest = {
    focus: normalizeQuickFocus(body.request.focus),
    minutes: Math.max(15, Math.min(120, body.request.minutes)),
    equipment_access: body.request.equipment_access ?? profile.equipment_access,
    training_location: body.request.training_location ?? profile.training_location,
    partner: Boolean(body.request.partner),
    note: body.request.note?.trim() || undefined,
    equipment_tags: body.request.equipment_tags?.length ? body.request.equipment_tags : undefined,
    place_name: body.request.place_name ?? null,
  };
  const fatigue = body.fatigue ?? [];
  const known = body.known ?? [];
  const rules = () => buildQuickSession({ profile, request: req, fatigue, known, seed: `${Date.now()}` });

  if (body.rulesOnly || !isOllamaConfigured()) {
    return Response.json({ session: rules() });
  }

  try {
    const messages = buildQuickSessionMessages({ profile, request: req, fatigue, known });
    for (let attempt = 1; attempt <= 2; attempt++) {
      const raw = await ollamaChatJson(messages, {
        temperature: attempt === 1 ? 0.5 : 0.3,
        numPredict: 3072,
        expectKey: "exercises",
      });
      let json: unknown;
      try {
        json = extractJson(raw);
      } catch {
        console.warn(`[quick-session] attempt ${attempt}: no usable JSON`, raw.slice(0, 300));
        continue;
      }
      const session = validateAiQuickSession({ json, profile, request: req, fatigue, known });
      if (!session) {
        console.warn(`[quick-session] attempt ${attempt}: failed validation`, raw.slice(0, 300));
        continue;
      }
      console.info(`[quick-session] AI session ok (attempt ${attempt}) · ${session.exercises.length} lifts · ${session.est_minutes} min`);
      return Response.json({ session });
    }
    return Response.json({ session: rules() });
  } catch (err) {
    console.warn("[quick-session] AI failed — using rules", err instanceof Error ? err.message : err);
    return Response.json({ session: rules() });
  }
}
