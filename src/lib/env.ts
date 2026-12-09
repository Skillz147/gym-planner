import { z } from "zod";

/** Documented default: Ollama Cloud API (Bearer OLLAMA_API_KEY). */
export const OLLAMA_CLOUD_BASE_URL = "https://ollama.com";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
});

const serverSchema = publicSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  VAPID_SUBJECT: z.string().min(1).optional(),
  OLLAMA_BASE_URL: z.string().url().optional(),
  OLLAMA_MODEL: z.string().min(1).optional(),
  OLLAMA_VISION_MODEL: z.string().min(1).optional(),
  OLLAMA_API_KEY: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16).optional(),
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

export function getPublicEnv(): PublicEnv {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

export function getServerEnv(): ServerEnv {
  return serverSchema.parse({
    ...getPublicEnv(),
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
    VAPID_PUBLIC_KEY:
      process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_SUBJECT: process.env.VAPID_SUBJECT,
    OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
    OLLAMA_MODEL: process.env.OLLAMA_MODEL ?? "gpt-oss:20b",
    OLLAMA_VISION_MODEL: process.env.OLLAMA_VISION_MODEL ?? "llava",
    OLLAMA_API_KEY: process.env.OLLAMA_API_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  });
}

export function getOllamaBaseUrl(): string {
  const env = getServerEnv();
  return (env.OLLAMA_BASE_URL ?? OLLAMA_CLOUD_BASE_URL).replace(/\/$/, "");
}

export function isSelfHostedOllama(baseUrl: string = getOllamaBaseUrl()): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
  } catch {
    return false;
  }
}

/** Server-side AI: cloud needs API key; self-hosted base URL works without one. */
export function isOllamaConfigured(): boolean {
  const env = getServerEnv();
  const base = getOllamaBaseUrl();
  if (isSelfHostedOllama(base)) return true;
  if (base === OLLAMA_CLOUD_BASE_URL || base === "https://www.ollama.com") {
    return Boolean(env.OLLAMA_API_KEY);
  }
  return true;
}

export function isSupabaseConfigured(): boolean {
  const e = getPublicEnv();
  return Boolean(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY);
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

export type RuntimeFeatureFlags = {
  supabase: boolean;
  push: boolean;
  ollama: boolean;
  ollamaCloud: boolean;
  guestMode: boolean;
};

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

export const REQUIRED_ENV_DOCS = [
  {
    key: "NEXT_PUBLIC_SUPABASE_URL",
    scope: "public",
    note: "Enables accounts, sync, server push. Omit for guest-only mode.",
  },
  {
    key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    scope: "public",
    note: "Supabase anon key (with RLS).",
  },
  {
    key: "SUPABASE_SERVICE_ROLE_KEY",
    scope: "server",
    note: "Cron/reminders dispatch & admin tasks only.",
  },
  {
    key: "NEXT_PUBLIC_APP_URL",
    scope: "public",
    note: "Canonical URL for auth redirects & push payloads.",
  },
  {
    key: "OLLAMA_BASE_URL",
    scope: "server",
    note: `Defaults to ${OLLAMA_CLOUD_BASE_URL}. Set to http://localhost:11434 for self-hosted.`,
  },
  {
    key: "OLLAMA_API_KEY",
    scope: "server",
    note: "Required for Ollama Cloud (Bearer). Optional for self-hosted.",
  },
  {
    key: "OLLAMA_MODEL",
    scope: "server",
    note: "Chat model (cloud name e.g. gpt-oss:20b).",
  },
  {
    key: "OLLAMA_VISION_MODEL",
    scope: "server",
    note: "Vision model for equipment snap (e.g. llava).",
  },
  {
    key: "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
    scope: "public",
    note: "Web Push (server-sent). Guest mode uses local notifications.",
  },
  { key: "VAPID_PRIVATE_KEY", scope: "server", note: "Web Push private key." },
  { key: "VAPID_SUBJECT", scope: "server", note: "mailto:you@example.com" },
  { key: "CRON_SECRET", scope: "server", note: "Secures /api/cron/reminders" },
] as const;