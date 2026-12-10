"use client";

import type { GuestPlan, GuestStore, GuestWorkoutSession } from "@/lib/guest/types";
import { EXERCISE_BY_ID } from "./library";
import type { ResolvedProgram, SessionFeedback } from "./types";

const ATTEMPT_KEY = "gp-training-ai-attempt";
const RETRY_MS = 6 * 60 * 60 * 1000;

/** Should the app quietly ask the coach to personalise the current program? */
export function shouldPersonaliseProgram(plan: GuestPlan | null): boolean {
  if (!plan || plan.source === "ai" || !plan.fingerprint) return false;
  if (typeof window === "undefined") return false;
  try {
    const last = JSON.parse(localStorage.getItem(ATTEMPT_KEY) ?? "null") as
      | { fingerprint?: string; at: number }
      | null;
    if (last && last.fingerprint === plan.fingerprint && Date.now() - last.at < RETRY_MS) {
      return false;
    }
  } catch {
    /* ignore */
  }
  return true;
}

function markAttempt(fingerprint: string | undefined) {
  try {
    localStorage.setItem(ATTEMPT_KEY, JSON.stringify({ fingerprint, at: Date.now() }));
  } catch {
    /* ignore */
  }
}

let inflight: Promise<GuestStore | null> | null = null;

/**
 * Ask the planner for a program (coach-planned when available, curated
 * otherwise) and save it. Returns null when offline / failed (plan stays).
 */
export function requestTrainingPlan(opts?: {
  request?: string;
  fresh?: boolean;
}): Promise<GuestStore | null> {
  if (inflight) return inflight;
  inflight = (async () => {
    const { loadGuestStore, trainingInputsFromStore, saveResolvedProgram } = await import(
      "@/lib/guest/repository"
    );
    const store = await loadGuestStore();
    if (!store.profile.onboarding_completed_at) return null;
    const inputs = trainingInputsFromStore(store);
    markAttempt(inputs.fingerprint);
    try {
      const res = await fetch("/api/training/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: inputs.profile,
          request: opts?.request?.slice(0, 300),
          seed: opts?.fresh ? `${Date.now()}` : inputs.fingerprint.slice(0, 60),
        }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { program?: ResolvedProgram };
      if (!json.program?.days?.length) return null;
      return await saveResolvedProgram(json.program, { fingerprint: inputs.fingerprint });
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function summariseSets(workout: GuestWorkoutSession, units: string): string {
  const unit = units === "imperial" ? "lb" : "kg";
  const byEx = new Map<string, string[]>();
  for (const s of workout.sets) {
    const list = byEx.get(s.exercise_id) ?? [];
    list.push(
      `${s.weight_kg != null ? `${s.weight_kg}${unit}×` : ""}${s.reps ?? "?"}${s.rpe ? ` @RPE${s.rpe}` : ""}`,
    );
    byEx.set(s.exercise_id, list);
  }
  return [...byEx.entries()]
    .map(([id, sets]) => `${EXERCISE_BY_ID.get(id)?.name ?? "Lift"}: ${sets.join(", ")}`)
    .join("\n")
    .slice(0, 2400);
}

/** Upgrade the rule-based review with an AI-written one in the athlete's tone. */
export async function requestSessionFeedback(workoutId: string): Promise<GuestStore | null> {
  const { loadGuestStore, saveWorkoutFeedback } = await import("@/lib/guest/repository");
  const store = await loadGuestStore();
  const workout = store.workouts.find((w) => w.id === workoutId);
  if (!workout?.feedback || workout.feedback.source === "ai") return null;
  try {
    const res = await fetch("/api/training/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: store.buddyProfile?.preferred_name || null,
        style: store.buddyProfile?.coaching_style ?? "balanced",
        goal: store.profile.goal,
        level: store.profile.experience_level,
        dayLabel: workout.day_label ?? null,
        summary: summariseSets(workout, store.profile.units),
        rules: {
          headline: workout.feedback.headline,
          message: workout.feedback.message,
          highlights: workout.feedback.highlights,
          adjustments: workout.feedback.adjustments,
        },
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      feedback?: { headline: string; message: string; tips?: string[] } | null;
    };
    if (!json.feedback) return null;
    const next: SessionFeedback = {
      ...workout.feedback,
      // The headline stays rule-based (always factually right); the coach
      // rewrites the message in the athlete's tone.
      headline: workout.feedback.headline,
      message: json.feedback.message,
      highlights: [...workout.feedback.highlights, ...(json.feedback.tips ?? [])].slice(0, 5),
      source: "ai",
    };
    return await saveWorkoutFeedback(workoutId, next);
  } catch {
    return null;
  }
}
