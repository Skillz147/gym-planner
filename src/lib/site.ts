import { getPublicEnv } from "@/lib/env.public";

/** Canonical product identity for Google, AI search, and social. */
export const siteConfig = {
  name: "Gym Planner",
  shortName: "Gym Planner",
  tagline: "Plan workouts, show up on time, train with your AI gym buddy.",
  description:
    "Gym Planner is an offline-first workout planner with an AI trainer, country-aware weekly diet, smart schedule densification, gear inventory, check-ins, and push reminders — so you actually get to the gym.",
  locale: "en_US",
  language: "en",
  category: "Health & Fitness",
  keywords: [
    "gym planner",
    "workout planner",
    "AI gym buddy",
    "AI personal trainer",
    "workout schedule",
    "fitness reminders",
    "meal plan for gym",
    "offline workout app",
    "PWA fitness app",
    "training log",
  ] as const,
  features: [
    "AI gym buddy that coaches in chat and can update your plan",
    "Auto-built weekly training schedule from your goal and experience",
    "Country-aware weekly diet that rolls with the calendar week",
    "Multi-gym equipment inventory with photo identify",
    "Daily check-ins, streaks, and hard-earned trophies",
    "Push or on-device reminders for sessions, meals, and growth nudges",
    "Works offline as a guest; optional account sync via Supabase",
  ] as const,
} as const;

/** Public, indexable routes (extend when you add marketing pages). */
export const publicRoutes = [
  {
    path: "/",
    title: "Gym Planner — AI workout planner & gym buddy",
    changeFrequency: "weekly" as const,
    priority: 1,
  },
  {
    path: "/about",
    title: "About Gym Planner",
    changeFrequency: "monthly" as const,
    priority: 0.8,
  },
  {
    path: "/earn",
    title: "Gym Planner trophy catalog",
    changeFrequency: "monthly" as const,
    priority: 0.7,
  },
  {
    path: "/privacy",
    title: "Gym Planner privacy policy",
    changeFrequency: "yearly" as const,
    priority: 0.3,
  },
  {
    path: "/terms",
    title: "Gym Planner terms of service",
    changeFrequency: "yearly" as const,
    priority: 0.3,
  },
] as const;

export function getSiteUrl(): string {
  const configured = getPublicEnv().NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

export function absoluteUrl(path = "/"): string {
  const base = getSiteUrl();
  if (!path || path === "/") return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
