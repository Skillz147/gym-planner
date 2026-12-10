"use client";

import type { GuestGym, GuestPlan, GuestStore, GuestWorkoutSession } from "@/lib/guest/types";
import { defaultPlace, placeTags } from "./places";
import { EXERCISE_BY_ID } from "./library";
import type { EquipmentAccess, QuickSessionPlan, QuickSessionRequest, ResolvedProgram, SessionFeedback } from "./types";
import type { QuickSessionResult } from "./quick-session";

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

export const QUICK_SESSION_EVENT = "gp:quick-session";

/** Ask the app shell to open the Train-now picker or a ready session. */
export function announceQuickSession(detail: { open: "picker" | "gym"; prefill?: Partial<QuickSessionRequest> }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(QUICK_SESSION_EVENT, { detail }));
}

/** Defaults for the Train-now picker from the profile. */
export function quickDefaults(store: GuestStore): QuickSessionRequest {
  const base: QuickSessionRequest = {
    focus: [],
    minutes: Math.max(20, Math.min(90, store.profile.session_length_minutes ?? 45)),
    equipment_access:
      store.profile.equipment_access ?? (store.profile.training_location === "home" ? "dumbbells" : "full_gym"),
    training_location: store.profile.training_location ?? "gym",
    partner: false,
  };
  const place = defaultPlace(store);
  return place ? withPlace(base, place) : base;
}

/** Point a Train-now request at a saved place (its gear + preset). */
export function withPlace(req: QuickSessionRequest, place: GuestGym): QuickSessionRequest {
  const tags = placeTags(place);
  return {
    ...req,
    place_id: place.id,
    place_name: place.name,
    training_location: place.is_home ? "home" : "gym",
    equipment_access: place.base_access ?? (tags ? null : req.equipment_access),
    equipment_tags: tags ?? undefined,
  };
}

/** Somewhere not saved — just a preset ("only dumbbells"). */
export function withPreset(req: QuickSessionRequest, access: EquipmentAccess): QuickSessionRequest {
  return {
    ...req,
    place_id: null,
    place_name: null,
    equipment_tags: undefined,
    equipment_access: access,
    training_location: access === "full_gym" || access === "basic_gym" ? "gym" : "home",
  };
}

/**
 * Plan an on-demand session (coach-planned, rules when offline) and keep it
 * on the device until it's done. Always returns a session.
 */
export async function requestQuickSession(input: QuickSessionRequest): Promise<{
  store: GuestStore;
  plan: QuickSessionPlan;
}> {
  const { loadGuestStore, saveQuickSession, trainingInputsFromStore } = await import("@/lib/guest/repository");
  const { buildQuickSession, fatigueCheck, normalizeQuickFocus } = await import("./quick-session");
  const { toLoggedSessions } = await import("./store");
  const store = await loadGuestStore();
  const { profile } = trainingInputsFromStore(store);
  const focus = normalizeQuickFocus(input.focus);
  const request: QuickSessionRequest = { ...input, focus, minutes: Math.max(15, Math.min(120, Math.round(input.minutes))) };
  const history = toLoggedSessions(store.workouts);
  const fatigue = fatigueCheck(history, focus);
  const known = [...new Set(store.workouts.flatMap((w) => w.sets.map((s) => s.exercise_id)))]
    .filter((id) => EXERCISE_BY_ID.has(id))
    .slice(0, 60);

  let result: QuickSessionResult | null = null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 75_000);
    const res = await fetch("/api/training/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, request, fatigue, known }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { session?: QuickSessionResult };
      const s = json.session;
      if (s?.exercises?.length && s.exercises.every((e) => EXERCISE_BY_ID.has(e.exercise_id))) result = s;
    }
  } catch {
    /* offline / slow — plan on the device */
  }
  result ??= buildQuickSession({ profile, request, fatigue, known, seed: `${Date.now()}` });

  const plan: QuickSessionPlan = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    source: result.source,
    label: result.label,
    focus,
    minutes: request.minutes,
    partner: request.partner,
    equipment_access: request.equipment_access,
    training_location: request.training_location,
    place_name: request.place_name ?? null,
    warmup: result.warmup,
    exercises: result.exercises,
    est_minutes: result.est_minutes,
    notes: result.notes,
    fatigue: result.fatigue,
  };
  const next = await saveQuickSession(plan);
  return { store: next, plan };
}
