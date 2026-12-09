/**
 * Public env helpers only. Import `@/lib/env.server` from API routes / RSC.
 * Keeping this barrel free of secrets so client imports stay safe.
 */
export {
  OLLAMA_CLOUD_BASE_URL,
  REQUIRED_ENV_DOCS,
  getPublicEnv,
  isSupabaseConfigured,
  type PublicEnv,
  type RuntimeFeatureFlags,
} from "@/lib/env.public";
