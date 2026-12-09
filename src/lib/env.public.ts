import { z } from "zod";

/** Documented default: Ollama Cloud API (Bearer OLLAMA_API_KEY). */
export const OLLAMA_CLOUD_BASE_URL = "https://ollama.com";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
});

export type PublicEnv = z.infer<typeof publicSchema>;

/** Empty `.env` values (`KEY=`) must not fail optional min-length fields. */
export function env(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function getPublicEnv(): PublicEnv {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: env(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: env(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
    NEXT_PUBLIC_APP_URL: env(process.env.NEXT_PUBLIC_APP_URL),
  });
}

export function isSupabaseConfigured(): boolean {
  const e = getPublicEnv();
  return Boolean(
    e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export type RuntimeFeatureFlags = {
  supabase: boolean;
  push: boolean;
  ollama: boolean;
  ollamaCloud: boolean;
  guestMode: boolean;
};

export const REQUIRED_ENV_DOCS = [
  {
    key: "NEXT_PUBLIC_SUPABASE_URL",
    scope: "public",
    note: "Enables accounts, sync, server push. Omit for guest-only mode.",
  },
  {
    key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    scope: "public",
    note: "Supabase publishable key (browser).",
  },
  {
    key: "SUPABASE_SECRET_KEY",
    scope: "server",
    note: "Supabase secret key (cron/admin only).",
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
  {
    key: "CRON_SECRET",
    scope: "server",
    note: "Secures /api/cron/reminders and /api/cron/diet (x-cron-secret).",
  },
  {
    key: "CRON_JOB_API_KEY",
    scope: "server",
    note: "cron-job.org API key (Bearer) from Console → Settings.",
  },
] as const;
