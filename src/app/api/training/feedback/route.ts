import { z } from "zod";
import { isOllamaConfigured } from "@/lib/env.server";
import { ollamaChatJson } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { buildFeedbackMessages, extractJson, feedbackSchema } from "@/lib/training/ai-plan";

export const maxDuration = 60;

const bodySchema = z.object({
  name: z.string().max(40).nullable().optional(),
  style: z.enum(["tough", "balanced", "supportive"]).nullable().optional(),
  goal: z.string().max(32).nullable().optional(),
  level: z.string().max(32).nullable().optional(),
  dayLabel: z.string().max(60).nullable().optional(),
  summary: z.string().max(2500),
  rules: z.object({
    headline: z.string().max(200),
    message: z.string().max(500).optional(),
    highlights: z.array(z.string().max(200)).max(6),
    adjustments: z.array(z.string().max(240)).max(6),
  }),
});

/** Rewrites the rule engine's session review in the athlete's coaching tone. */
export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`training-feedback:${ip}`, 10, 60_000);
  if (!limited.ok) {
    return Response.json({ error: "Too many requests." }, { status: 429 });
  }
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!isOllamaConfigured()) return Response.json({ feedback: null });
  try {
    const raw = await ollamaChatJson(buildFeedbackMessages(body), {
      temperature: 0.7,
      expectKey: "headline",
    });
    const parsed = feedbackSchema.safeParse(extractJson(raw));
    if (!parsed.success) {
      console.warn("[training-feedback] invalid AI reply:", raw.slice(0, 200));
      return Response.json({ feedback: null });
    }
    return Response.json({ feedback: parsed.data });
  } catch (err) {
    console.warn("[training-feedback] AI failed", err instanceof Error ? err.message : err);
    return Response.json({ feedback: null });
  }
}
