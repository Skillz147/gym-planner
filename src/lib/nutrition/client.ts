"use client";

import type { GuestDietPlan, GuestStore } from "@/lib/guest/types";
import type { ResolvedPlan } from "./types";

const ATTEMPT_KEY = "gp-diet-ai-attempt";
const RETRY_MS = 6 * 60 * 60 * 1000;

/** Should the sheet quietly ask the coach to personalise this week's plan? */
export function shouldPersonalise(plan: GuestDietPlan | null): boolean {
  if (!plan || plan.source === "ai" || plan.source === "coach") return false;
  if (typeof window === "undefined") return false;
  try {
    const last = JSON.parse(localStorage.getItem(ATTEMPT_KEY) ?? "null") as
      | { weekKey: string; fingerprint?: string; at: number }
      | null;
    if (
      last &&
      last.weekKey === plan.weekKey &&
      last.fingerprint === plan.fingerprint &&
      Date.now() - last.at < RETRY_MS
    ) {
      return false;
    }
  } catch {
    /* ignore */
  }
  return true;
}

function markAttempt(plan: GuestDietPlan | null) {
  try {
    localStorage.setItem(
      ATTEMPT_KEY,
      JSON.stringify({ weekKey: plan?.weekKey, fingerprint: plan?.fingerprint, at: Date.now() }),
    );
  } catch {
    /* ignore */
  }
}

/**
 * Ask the planner for a full week (coach-planned when available, curated
 * otherwise) and save it locally. Returns the updated store, or null when
 * offline / the request failed (the existing plan stays).
 */
export async function requestDietPlan(opts?: {
  request?: string;
  fresh?: boolean;
}): Promise<GuestStore | null> {
  const { loadGuestStore, dietInputsFromStore, saveResolvedDietPlan } = await import(
    "@/lib/guest/repository"
  );
  const store = await loadGuestStore();
  if (!store.profile.onboarding_completed_at) return null;
  const inputs = dietInputsFromStore(store);
  markAttempt(store.dietPlan);
  try {
    const res = await fetch("/api/diet/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile: inputs.profile,
        preferences: inputs.preferences,
        trainingDays: inputs.trainingDays,
        request: opts?.request?.slice(0, 300),
        seed: opts?.fresh ? `${Date.now()}` : store.dietPlan?.weekKey,
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { plan?: ResolvedPlan };
    if (!json.plan?.days?.length || !json.plan.targets) return null;
    const next = await saveResolvedDietPlan(json.plan);
    markAttempt(next.dietPlan);
    return next;
  } catch {
    return null;
  }
}
