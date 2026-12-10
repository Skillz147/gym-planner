import "server-only";
import { z } from "zod";
import {
  env,
  getPublicEnv,
  isSupabaseConfigured,
  OLLAMA_CLOUD_BASE_URL,
  type RuntimeFeatureFlags,
} from "@/lib/env.public";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1).optional(),
  VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  VAPID_SUBJECT: z.string().min(1).optional(),
  OLLAMA_BASE_URL: z.string().url().optional(),
  OLLAMA_MODEL: z.string().min(1).optional(),
  OLLAMA_VISION_MODEL: z.string().min(1).optional(),
  OLLAMA_API_KEY: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  /** cron-job.org REST API key (Bearer). Manage jobs at https://api.cron-job.org */
  CRON_JOB_API_KEY: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof serverSchema> &
  ReturnType<typeof getPublicEnv>;

export function getServerEnv(): ServerEnv {
  return {
    ...getPublicEnv(),
    ...serverSchema.parse({
      SUPABASE_SECRET_KEY: env(process.env.SUPABASE_SECRET_KEY),
      VAPID_PRIVATE_KEY: env(process.env.VAPID_PRIVATE_KEY),
      VAPID_PUBLIC_KEY: env(
        process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      ),
      VAPID_SUBJECT: env(process.env.VAPID_SUBJECT),
      OLLAMA_BASE_URL: env(process.env.OLLAMA_BASE_URL),
      OLLAMA_MODEL: env(process.env.OLLAMA_MODEL) ?? "gpt-oss:20b",
      OLLAMA_VISION_MODEL: env(process.env.OLLAMA_VISION_MODEL) ?? "gemma4:31b",
      OLLAMA_API_KEY: env(process.env.OLLAMA_API_KEY),
      CRON_SECRET: env(process.env.CRON_SECRET),
      CRON_JOB_API_KEY: env(process.env.CRON_JOB_API_KEY),
    }),
  };
}

export function getOllamaBaseUrl(): string {
  const serverEnv = getServerEnv();
  return (serverEnv.OLLAMA_BASE_URL ?? OLLAMA_CLOUD_BASE_URL).replace(/\/$/, "");
}

export function isSelfHostedOllama(
  baseUrl: string = getOllamaBaseUrl(),
): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

/** Server-side AI: cloud needs API key; self-hosted base URL works without one. */
export function isOllamaConfigured(): boolean {
  const serverEnv = getServerEnv();
  const base = getOllamaBaseUrl();
  if (isSelfHostedOllama(base)) return true;
  if (base === OLLAMA_CLOUD_BASE_URL || base === "https://www.ollama.com") {
    return Boolean(serverEnv.OLLAMA_API_KEY);
  }
  return true;
}

export function isPushConfigured(): boolean {
  const e = getServerEnv();
  return Boolean(
    e.VAPID_PUBLIC_KEY &&
      e.VAPID_PRIVATE_KEY &&
      e.VAPID_SUBJECT &&
      getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  );
}

export function getRuntimeFeatureFlags(): RuntimeFeatureFlags {
  const base = getOllamaBaseUrl();
  return {
    supabase: isSupabaseConfigured(),
    push: isPushConfigured(),
    ollama: isOllamaConfigured(),
    ollamaCloud: !isSelfHostedOllama(base),
    guestMode: !isSupabaseConfigured(),
  };
}
