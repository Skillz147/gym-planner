import { SEED_EXERCISES, SEED_TEMPLATES } from "@/data/seed-library";
import { selectTemplateSlug, type OnboardingAnswers } from "@/lib/plan-generator";
import { DEFAULT_TIMEZONE } from "@/lib/timezone";
import { GUEST_STORE_KEY, idbGet, idbSet } from "./idb";
import type {
  GuestEquipment,
  GuestPlan,
  GuestProfile,
  GuestScheduledSession,
  GuestStore,
  GuestWorkoutSession,
} from "./types";

function uuid(): string {
  return crypto.randomUUID();
}

export function defaultProfile(): GuestProfile {
  return {
    display_name: "Guest",
    timezone: DEFAULT_TIMEZONE,
    experience_level: null,
    goal: null,
    days_per_week: null,
    session_length_minutes: null,
    preferred_training_times: [],
    injuries_limitations: null,
    training_location: null,
    units: "metric",
    travel_minutes: 20,
    onboarding_completed_at: null,
  };
}

export function defaultStore(): GuestStore {
  return {
    version: 1,
    profile: defaultProfile(),
    exercises: SEED_EXERCISES,
    plan: null,
    sessions: [],
    workouts: [],
    equipment: [],
    photoBlobs: {},
  };
}

export async function loadGuestStore(): Promise<GuestStore> {
  const existing = await idbGet<GuestStore>(GUEST_STORE_KEY);
  if (!existing) {
    const fresh = defaultStore();
    await idbSet(GUEST_STORE_KEY, fresh);
    return fresh;
  }
  return existing;
}

export async function saveGuestStore(store: GuestStore): Promise<void> {
  await idbSet(GUEST_STORE_KEY, store);
}

export function instantiateGuestPlan(answers: OnboardingAnswers): GuestPlan {
  const slugs = SEED_TEMPLATES.map((t) => t.slug);
  const slug = selectTemplateSlug(answers, slugs);
  const template = SEED_TEMPLATES.find((t) => t.slug === slug) ?? SEED_TEMPLATES[0];
  const bySlug = new Map(SEED_EXERCISES.map((e) => [e.slug, e]));

  return {
    id: uuid(),
    name: template.name,
    template_slug: template.slug,
    is_active: true,
    days: template.days.map((day, i) => ({
      id: uuid(),
      sort_order: i + 1,
      label: day.label,
      focus: day.focus,
      exercises: day.exercises.map((ex) => {
        const exercise = bySlug.get(ex.exerciseSlug);
        return {
          id: uuid(),
          exercise_id: exercise?.id ?? ex.exerciseSlug,
          sort_order: ex.sort_order,
          target_sets: ex.target_sets,
          reps_min: ex.reps_min,
          reps_max: ex.reps_max,
          rest_seconds: ex.rest_seconds,
          notes: ex.notes,
        };
      }),
    })),
  };
}

export async function completeGuestOnboarding(
  profile: Partial<GuestProfile> & OnboardingAnswers,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.profile = {
    ...store.profile,
    ...profile,
    onboarding_completed_at: new Date().toISOString(),
  };
  store.plan = instantiateGuestPlan(profile);
  await saveGuestStore(store);
  return store;
}

export async function upsertGuestSession(
  session: Omit<GuestScheduledSession, "id"> & { id?: string },
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const id = session.id ?? uuid();
  const idx = store.sessions.findIndex((s) => s.id === id);
  const row: GuestScheduledSession = { ...session, id };
  if (idx >= 0) store.sessions[idx] = row;
  else store.sessions.push(row);
  store.sessions.sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
  );
  await saveGuestStore(store);
  return store;
}

export async function addGuestWorkout(workout: GuestWorkoutSession): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.workouts.unshift(workout);
  if (workout.scheduled_session_id) {
    const s = store.sessions.find((x) => x.id === workout.scheduled_session_id);
    if (s) s.status = "completed";
  }
  await saveGuestStore(store);
  return store;
}

export async function addGuestEquipment(
  item: {
    name: string;
    category: string;
    equipment_tags: string[];
    confirmed?: boolean;
    photoDataUrl?: string | null;
  },
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const id = uuid();
  let photo_blob_id: string | null = null;
  if (item.photoDataUrl) {
    photo_blob_id = uuid();
    store.photoBlobs[photo_blob_id] = item.photoDataUrl;
  }
  store.equipment.push({
    id,
    name: item.name,
    category: item.category,
    equipment_tags: item.equipment_tags,
    photo_blob_id,
    confirmed: item.confirmed ?? true,
  });
  await saveGuestStore(store);
  return store;
}