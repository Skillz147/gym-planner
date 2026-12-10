import {
  buildBuddyAutoSessions,
  isBuddyAutoSession,
  needsScheduleRefresh,
  pickTrainingWeekdays,
} from "@/lib/auto-schedule";
import { defaultCheckInState, localDateKey } from "@/lib/check-in";
import {
  applyTrophyEarns,
  detectNewTrophies,
  normalizeCheckInState,
} from "@/lib/trophies";
import {
  buildTrainingJourney,
  computeJourneyAdaptation,
  toJourneySync,
} from "@/lib/training-journey";
import {
  defaultBuddyProfile,
  normalizeBuddyProfile,
  type BuddyAthleteProfile,
} from "@/lib/buddy-intro";
import type { OnboardingAnswers } from "@/lib/plan-generator";
import { EXERCISE_BY_ID, EXERCISE_LIBRARY, findExercise } from "@/lib/training/library";
import { buildCuratedProgram, candidatesFor, availableTags, levelCap, trainingDaysCount } from "@/lib/training/generator";
import { sessionFeedbackRules } from "@/lib/training/progression";
import {
  injuriesFromStore,
  programToGuestPlan,
  toLoggedSessions,
  trainingFingerprint,
  trainingProfileFromStore,
  extraSessionAdjustment,
} from "@/lib/training/store";
import type { QuickSessionPlan, ResolvedProgram, SessionFeedback } from "@/lib/training/types";
import { normalizeReminderPrefs, prefsToColumns, type ReminderPrefs } from "@/lib/coach-notifications";
import { DEFAULT_TIMEZONE, formatInTimezone } from "@/lib/timezone";
import { ensureDefaultPlace } from "@/lib/training/places";
import { GUEST_STORE_KEY, idbGet, idbSet } from "./idb";
import {
  normalizeEquipmentCategory,
  normalizeEquipmentTags,
} from "@/lib/equipment-tags";
import { inferCountryFromTimezone } from "@/lib/countries";
import { dietWeekKey } from "@/lib/diet-generator";
import { buildCuratedPlan, defaultTrainingDays } from "@/lib/nutrition/generator";
import { computeNutritionTargets } from "@/lib/nutrition/targets";
import type {
  DietPreference,
  NutritionProfile,
  ResolvedPlan,
} from "@/lib/nutrition/types";
import type {
  GuestCheckInState,
  GuestDietDay,
  GuestDietMeal,
  GuestDietPlan,
  GuestEquipment,
  GuestGym,
  GuestPlan,
  GuestProfile,
  GuestScheduledSession,
  GuestStore,
  GuestTrophy,
  GuestWorkoutSession,
} from "./types";
import type { ExperienceLevel, Goal, TrainingLocation } from "@/types/database";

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
    country_code: inferCountryFromTimezone(DEFAULT_TIMEZONE),
    height_cm: null,
    weight_kg: null,
    age_years: null,
    sex: null,
    equipment_access: null,
    injury_areas: [],
    focus_areas: [],
    preferred_split: "auto",
    training_days: [],
    onboarding_completed_at: null,
  };
}

function normalizeProfile(profile: GuestProfile): GuestProfile {
  const merged = {
    ...defaultProfile(),
    ...profile,
    height_cm: profile.height_cm ?? null,
    weight_kg: profile.weight_kg ?? null,
    age_years: profile.age_years ?? null,
    sex: profile.sex ?? null,
    equipment_access: profile.equipment_access ?? null,
    injury_areas: Array.isArray(profile.injury_areas) ? profile.injury_areas : [],
    focus_areas: Array.isArray(profile.focus_areas) ? profile.focus_areas : [],
    preferred_split: profile.preferred_split ?? "auto",
    training_days: Array.isArray(profile.training_days)
      ? [...new Set(profile.training_days.filter((d) => d >= 0 && d <= 6))].sort()
      : [],
    country_code:
      profile.country_code ??
      inferCountryFromTimezone(profile.timezone || DEFAULT_TIMEZONE),
  };
  return merged;
}

export function defaultStore(): GuestStore {
  return {
    version: 7,
    profile: defaultProfile(),
    buddyProfile: defaultBuddyProfile(),
    checkIn: defaultCheckInState(7),
    exercises: EXERCISE_LIBRARY,
    plan: null,
    sessions: [],
    workouts: [],
    gyms: [],
    photoBlobs: {},
    dietPlan: null,
  };
}

function migrateStore(
  store: GuestStore & {
    buddyProfile?: BuddyAthleteProfile;
    checkIn?: GuestCheckInState;
    equipment?: GuestEquipment[];
    gyms?: GuestGym[];
  },
): GuestStore {
  let bumped = false;
  if (!store.buddyProfile) {
    store.buddyProfile = defaultBuddyProfile();
    bumped = true;
  } else {
    const before = JSON.stringify(store.buddyProfile);
    store.buddyProfile = normalizeBuddyProfile(store.buddyProfile);
    if (JSON.stringify(store.buddyProfile) !== before) bumped = true;
  }
  if (store.profile) {
    const before = JSON.stringify(store.profile);
    store.profile = normalizeProfile(store.profile);
    if (JSON.stringify(store.profile) !== before) bumped = true;
  }

  if (!store.checkIn) {
    const weekly =
      typeof store.profile?.days_per_week === "number"
        ? Math.min(7, Math.max(1, store.profile.days_per_week))
        : 7;
    store.checkIn = defaultCheckInState(weekly);
    bumped = true;
  } else {
    const before = JSON.stringify(store.checkIn);
    store.checkIn = normalizeCheckInState(store.checkIn);
    if (JSON.stringify(store.checkIn) !== before) bumped = true;
  }

  // v4: refresh exercise library + rebuild plan from profile (beginner-safe)
  if ((store.version ?? 1) < 4) {
    store.version = 4;
    bumped = true;
  }

  // v6: country + diet plan defaults
  if ((store.version ?? 1) < 6) {
    if (!store.profile.country_code) {
      store.profile.country_code = inferCountryFromTimezone(
        store.profile.timezone || DEFAULT_TIMEZONE,
      );
    }
    if (store.dietPlan === undefined) store.dietPlan = null;
    store.version = 6;
    bumped = true;
  }

  // v5: flat equipment → gyms with nested inventory
  if ((store.version ?? 1) < 5 || !Array.isArray(store.gyms)) {
    const legacy = Array.isArray(store.equipment) ? store.equipment : [];
    const existingGyms = Array.isArray(store.gyms) ? store.gyms : [];
    if (existingGyms.length === 0 && legacy.length > 0) {
      const isHome = store.profile?.training_location === "home";
      store.gyms = [
        {
          id: uuid(),
          name: isHome ? "Home" : "My gym",
          is_home: isHome,
          equipment: legacy.map((eq) => ({
            ...eq,
            equipment_tags: normalizeEquipmentTags(eq.equipment_tags),
            category: normalizeEquipmentCategory(eq.category),
            identified_by_ai: eq.identified_by_ai ?? false,
            confirmed: eq.confirmed ?? true,
          })),
        },
      ];
    } else {
      store.gyms = existingGyms.map((g) => ({
        ...g,
        equipment: (g.equipment ?? []).map((eq) => ({
          ...eq,
          equipment_tags: normalizeEquipmentTags(eq.equipment_tags),
          category: normalizeEquipmentCategory(eq.category),
          identified_by_ai: eq.identified_by_ai ?? false,
          confirmed: eq.confirmed ?? true,
        })),
      }));
    }
    delete store.equipment;
    store.version = Math.max(store.version ?? 1, 5);
    bumped = true;
  }

  if (store.dietPlan === undefined) {
    store.dietPlan = null;
    bumped = true;
  }

  // v7: curated training library + research-based programs (rebuilt on next sync)
  if ((store.version ?? 1) < 7) {
    store.exercises = EXERCISE_LIBRARY;
    if (store.plan) store.plan.fingerprint = undefined;
    store.version = 7;
    bumped = true;
  } else if (store.exercises?.length !== EXERCISE_LIBRARY.length) {
    store.exercises = EXERCISE_LIBRARY;
    bumped = true;
  }

  // v8: saved training places — one default, existing gear migrates into it.
  if (ensureDefaultPlace(store as GuestStore, uuid)) bumped = true;

  if (bumped) store.version = Math.max(store.version ?? 1, 7);
  return store as GuestStore;
}

export async function loadGuestStore(): Promise<GuestStore> {
  const existing = await idbGet<
    GuestStore & { buddyProfile?: BuddyAthleteProfile; checkIn?: GuestCheckInState }
  >(GUEST_STORE_KEY);
  if (!existing) {
    const fresh = defaultStore();
    await idbSet(GUEST_STORE_KEY, fresh);
    return fresh;
  }
  const migrated = migrateStore(existing);
  const needsPersist =
    !existing.buddyProfile ||
    !existing.checkIn ||
    !(existing.checkIn as GuestCheckInState).trophies ||
    (existing.version ?? 1) < 7 ||
    !Array.isArray((existing as GuestStore).gyms) ||
    (Boolean(existing.profile?.onboarding_completed_at) &&
      !((existing as GuestStore).gyms ?? []).some((g) => g.is_default)) ||
    migrated.checkIn.points !== (existing.checkIn?.points ?? 0) ||
    (migrated.checkIn.trophies?.length ?? 0) !==
      ((existing.checkIn as GuestCheckInState | undefined)?.trophies?.length ?? 0);
  if (needsPersist) await idbSet(GUEST_STORE_KEY, migrated);
  return migrated;
}

export async function saveBuddyProfile(profile: BuddyAthleteProfile): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.buddyProfile = normalizeBuddyProfile(profile);
  if (profile.preferred_name.trim()) {
    store.profile.display_name = profile.preferred_name.trim();
  }
  // Trainer books the calendar as soon as intake is done
  if (profile.intro_completed_at) {
    applyBuddyAutoSchedule(store, true);
  }
  await saveGuestStore(store);
  if (profile.intro_completed_at) {
    await syncSessionsRemote(store);
  }
  return store;
}

export async function saveGuestStore(store: GuestStore): Promise<void> {
  await idbSet(GUEST_STORE_KEY, store);
}

/** Curated, research-based program for the current profile (AI can replace it). */
export function buildPlanForStore(store: GuestStore, seed?: string): GuestPlan {
  const fingerprint = trainingFingerprint(store);
  const program = buildCuratedProgram({
    profile: trainingProfileFromStore(store),
    seed: seed ?? fingerprint,
  });
  return programToGuestPlan(program, { fingerprint, previous: store.plan });
}

/** Promote experience level and rebuild plan + schedule for the new tier. */
export async function advanceExperienceLevel(
  next: "intermediate" | "advanced",
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const current = store.profile.experience_level ?? "beginner";
  const allowed =
    (current === "beginner" && next === "intermediate") ||
    (current === "intermediate" && next === "advanced");
  if (!allowed) return store;

  store.profile.experience_level = next;
  store.journeySync = undefined;
  syncTrainingSystem(store);
  await saveGuestStore(store);
  await syncProfileRemote(store);
  await syncSessionsRemote(store);
  return store;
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
  store.profile = normalizeProfile(store.profile);
  ensureDefaultPlace(store, uuid);
  store.plan = buildPlanForStore(store);
  store.journeySync = undefined;
  if (typeof profile.days_per_week === "number") {
    store.checkIn.weeklyGoal = Math.min(7, Math.max(1, profile.days_per_week));
  }
  syncTrainingSystem(store);
  ensureWeeklyDietOnStore(store, true);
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

function applyBuddyAutoSchedule(store: GuestStore, force = false): boolean {
  if (!store.plan?.days.length) return false;
  const now = Date.now();
  if (!force && !needsScheduleRefresh(store.sessions)) return false;

  // Keep completed/skipped/missed + non-auto future one-offs; replace future auto slots
  store.sessions = store.sessions.filter((s) => {
    const future = new Date(s.scheduled_at).getTime() > now;
    if (!future) return true;
    if (s.status !== "planned") return true;
    return !isBuddyAutoSession(s);
  });

  const days = trainingDaysCount(trainingProfileFromStore(store));

  const built = buildBuddyAutoSessions({
    plan: store.plan,
    profile: {
      ...store.profile,
      days_per_week: Math.min(7, Math.max(1, days)),
    },
    weekdays: store.profile.training_days?.length ? store.profile.training_days : undefined,
    energyWindow: store.buddyProfile?.energy_window,
    horizonDays: 14,
  });

  for (const row of built) {
    store.sessions.push({ ...row, id: uuid() });
  }
  store.sessions.sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
  );
  return built.length > 0;
}

/**
 * Keep plan targets + rolling schedule aligned with journey (logs/check-ins).
 * Returns whether plan/schedule densification changed.
 */
function syncTrainingSystem(store: GuestStore): boolean {
  if (!store.profile.onboarding_completed_at) return false;
  if (ensureDefaultPlace(store, uuid)) void syncGymsRemote(store);

  // Journey snapshot (phase / level-up readiness). Load + volume progression
  // now come from the progression engine, not blanket set/rep bonuses.
  const journey = buildTrainingJourney({
    profile: store.profile,
    buddyProfile: store.buddyProfile,
    checkIn: store.checkIn,
    workouts: store.workouts,
    plan: store.plan,
    timezone: store.profile.timezone,
    journeySync: store.journeySync,
  });
  const adapt = computeJourneyAdaptation(journey, store.profile);
  if (store.journeySync?.fingerprint !== adapt.fingerprint) {
    store.journeySync = toJourneySync(adapt);
  }

  const fp = trainingFingerprint(store);
  if (store.plan?.days.length && store.plan.fingerprint === fp) {
    return applyBuddyAutoSchedule(store, false);
  }

  store.plan = buildPlanForStore(store);
  const effectiveDays = trainingDaysCount(trainingProfileFromStore(store));
  store.checkIn.weeklyGoal = Math.min(7, Math.max(store.checkIn.weeklyGoal, effectiveDays));
  applyBuddyAutoSchedule(store, true);
  return true;
}

/** Inputs the training planner needs (API request body). */
export function trainingInputsFromStore(store: GuestStore) {
  return { profile: trainingProfileFromStore(store), fingerprint: trainingFingerprint(store) };
}

/** Save a program from the planner (AI or curated) and re-book the schedule. */
export async function saveResolvedProgram(
  program: ResolvedProgram,
  opts?: { fingerprint?: string },
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const fingerprint = trainingFingerprint(store);
  if (opts?.fingerprint && opts.fingerprint !== fingerprint) return store; // profile moved on
  store.plan = programToGuestPlan(program, { fingerprint, previous: store.plan });
  applyBuddyAutoSchedule(store, true);
  await saveGuestStore(store);
  await syncSessionsRemote(store);
  await syncProfileRemote(store);
  return store;
}

/** Swap one exercise across the program for a safe same-pattern option. */
export async function swapPlanExercise(
  fromRef: string,
  toRef?: string,
): Promise<{ store: GuestStore; from: string | null; to: string | null }> {
  const store = await loadGuestStore();
  if (!store.plan) return { store, from: null, to: null };
  const rows = store.plan.days.flatMap((d) => d.exercises);
  const fromEx =
    rows
      .map((r) => EXERCISE_BY_ID.get(r.exercise_id))
      .find((e) => e && (e.id === fromRef || e.name.toLowerCase().includes(fromRef.trim().toLowerCase()))) ??
    findExercise(fromRef);
  if (!fromEx || !rows.some((r) => r.exercise_id === fromEx.id)) {
    return { store, from: null, to: null };
  }
  const profile = trainingProfileFromStore(store);
  const tags = availableTags(profile);
  const injuries = injuriesFromStore(store);
  const cap = levelCap(profile.experience_level);
  const allowed = candidatesFor({ patterns: [fromEx.pattern], tags, cap, injuries }).filter(
    (c) => c.id !== fromEx.id,
  );
  const wanted = toRef ? findExercise(toRef) : null;
  const inProgram = new Set(rows.map((r) => r.exercise_id));
  const to =
    (wanted && allowed.find((c) => c.id === wanted.id)) ??
    allowed
      .filter((c) => !inProgram.has(c.id))
      .sort(
        (a, b) =>
          b.friendly.filter((f) => injuries.includes(f)).length -
            a.friendly.filter((f) => injuries.includes(f)).length ||
          Number(b.loadable) - Number(a.loadable),
      )[0] ??
    allowed[0];
  if (!to) return { store, from: fromEx.name, to: null };
  for (const day of store.plan.days) {
    for (const row of day.exercises) {
      if (row.exercise_id !== fromEx.id) continue;
      row.exercise_id = to.id;
      if (to.timed && !fromEx.timed) {
        row.reps_min = 20;
        row.reps_max = 40;
      } else if (!to.loadable && fromEx.loadable) {
        row.reps_min = Math.max(row.reps_min, 8);
        row.reps_max = Math.max(row.reps_max, 15);
      }
    }
  }
  await saveGuestStore(store);
  return { store, from: fromEx.name, to: to.name };
}

/** Start a lighter week now (athlete asked, or the coach suggested it). */
export async function startDeloadWeek(days = 7): Promise<GuestStore> {
  const store = await loadGuestStore();
  if (!store.plan) return store;
  const now = new Date();
  store.plan.deload_until = new Date(now.getTime() + days * 86_400_000).toISOString();
  store.plan.last_deload_at = now.toISOString();
  await saveGuestStore(store);
  return store;
}

export async function saveWorkoutFeedback(
  workoutId: string,
  feedback: SessionFeedback,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const w = store.workouts.find((x) => x.id === workoutId);
  if (w) {
    w.feedback = feedback;
    await saveGuestStore(store);
  }
  return store;
}

export async function setReminderPrefs(prefs: Partial<ReminderPrefs>): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.reminderPrefs = normalizeReminderPrefs(
    { ...(store.reminderPrefs ?? {}), ...prefs },
    store.buddyProfile?.accountability,
  );
  await saveGuestStore(store);
  await syncReminderPrefsRemote(store);
  return store;
}

async function syncReminderPrefsRemote(store: GuestStore): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const prefs = normalizeReminderPrefs(store.reminderPrefs, store.buddyProfile?.accountability);
    const { error } = await supabase
      .from("notification_preferences")
      .upsert({ user_id: user.id, ...prefsToColumns(prefs), updated_at: new Date().toISOString() });
    if (error) console.error("[reminders] prefs sync failed", error.message);
    await syncProfileRemote(store);
  } catch (err) {
    console.error("[reminders] prefs sync failed", err);
  }
}

/** Inputs the nutrition planner needs, derived from the local store. */
export function dietInputsFromStore(store: GuestStore): {
  profile: NutritionProfile;
  preferences: DietPreference[];
  trainingDays: number[];
  fingerprint: string;
} {
  const p = store.profile;
  const profile: NutritionProfile = {
    goal: p.goal,
    experience_level: p.experience_level,
    days_per_week: p.days_per_week,
    session_length_minutes: p.session_length_minutes,
    height_cm: p.height_cm,
    weight_kg: p.weight_kg,
    age_years: p.age_years,
    sex: p.sex,
    country_code: p.country_code ?? null,
  };
  const preferences = [...(store.dietPreferences ?? [])];
  // Booked weekdays (JS Sunday = 0) → Monday-first indices.
  const booked = [
    ...new Set(
      store.sessions
        .filter((s) => s.status === "planned" && !s.is_rest_day && s.recurrence)
        .map((s) => (s.recurrence!.dayOfWeek + 6) % 7),
    ),
  ].sort();
  const trainingDays = booked.length ? booked : defaultTrainingDays(p.days_per_week);
  const fingerprint = JSON.stringify([
    profile.goal,
    profile.experience_level,
    profile.days_per_week,
    profile.height_cm,
    profile.weight_kg,
    profile.age_years,
    profile.sex,
    profile.country_code,
    [...preferences].sort(),
  ]);
  return { profile, preferences, trainingDays, fingerprint };
}

function resolvedToGuestPlan(
  plan: ResolvedPlan,
  meta: { id: string; weekKey: string; fingerprint: string },
): GuestDietPlan {
  return {
    id: meta.id,
    title: plan.title,
    goalNote: plan.goalNote,
    country_code: null,
    weekKey: meta.weekKey,
    updated_at: new Date().toISOString(),
    days: plan.days.map(
      (d): GuestDietDay => ({
        id: uuid(),
        label: d.label,
        training: d.training,
        totals: d.totals,
        meals: d.meals.map(
          (m): GuestDietMeal => ({
            id: uuid(),
            name: m.name,
            slot: m.slot,
            items: m.items,
            notes: m.note,
            macros: m.macros,
          }),
        ),
      }),
    ),
    shoppingNotes: plan.shoppingNotes,
    targets: plan.targets,
    source: plan.source,
    tips: plan.tips,
    preferences: plan.preferences,
    fingerprint: meta.fingerprint,
  };
}

/**
 * Auto-generate / roll weekly diet when missing, week changed, or profile /
 * preferences drift. Builds the curated plan instantly (works offline); the
 * diet sheet then asks the coach for a personalised week on top.
 * Returns true if the diet plan was written.
 */
function ensureWeeklyDietOnStore(store: GuestStore, force = false): boolean {
  if (!store.profile.onboarding_completed_at) return false;
  const weekKey = dietWeekKey(store.profile.timezone);
  const plan = store.dietPlan;
  const country = store.profile.country_code ?? null;
  const inputs = dietInputsFromStore(store);

  const needs =
    force ||
    !plan ||
    !plan.weekKey ||
    plan.weekKey !== weekKey ||
    (plan.country_code ?? null) !== country ||
    !plan.days?.length ||
    !plan.targets ||
    (plan.source !== "coach" && plan.fingerprint !== inputs.fingerprint);

  if (!needs) return false;

  const curated = buildCuratedPlan({
    profile: inputs.profile,
    preferences: inputs.preferences,
    trainingDays: inputs.trainingDays,
    seed: weekKey,
  });
  store.dietPlan = {
    ...resolvedToGuestPlan(curated, {
      id: plan?.id ?? uuid(),
      weekKey,
      fingerprint: inputs.fingerprint,
    }),
    country_code: country,
  };
  return true;
}

/** Save a plan returned by the diet planner (AI or curated). */
export async function saveResolvedDietPlan(plan: ResolvedPlan): Promise<GuestStore> {
  const store = await loadGuestStore();
  const inputs = dietInputsFromStore(store);
  store.dietPlan = {
    ...resolvedToGuestPlan(plan, {
      id: store.dietPlan?.id ?? uuid(),
      weekKey: dietWeekKey(store.profile.timezone),
      fingerprint: inputs.fingerprint,
    }),
    country_code: store.profile.country_code ?? null,
  };
  await saveGuestStore(store);
  return store;
}

/** Update diet filters; the next plan request uses them. */
export async function setDietPreferences(prefs: DietPreference[]): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.dietPreferences = [...new Set(prefs)];
  await saveGuestStore(store);
  return store;
}

/** Public: ensure this week's diet exists (client "cron" on open / schedule). */
export async function ensureWeeklyDiet(force = false): Promise<GuestStore> {
  const store = await loadGuestStore();
  if (!ensureWeeklyDietOnStore(store, force)) return store;
  await saveGuestStore(store);
  return store;
}

/** Ensure Buddy's weekly schedule exists (no chat). */
export async function ensureBuddySchedule(): Promise<GuestStore> {
  const store = await loadGuestStore();
  const { hasOrphanedSessions } = await import("@/lib/session-workout");
  const systemChanged = syncTrainingSystem(store);
  const force = hasOrphanedSessions(store);
  const scheduled = applyBuddyAutoSchedule(store, force);
  const dietChanged = ensureWeeklyDietOnStore(store, false);
  if (!systemChanged && !scheduled && !dietChanged) return store;
  await saveGuestStore(store);
  if (systemChanged || scheduled) {
    await syncSessionsRemote(store);
    await syncProfileRemote(store); // refresh coach_state for server pushes
  }
  return store;
}

/** Rebuild the next 2 weeks from plan + energy/prefs. */
export async function rebuildBuddySchedule(): Promise<GuestStore> {
  const store = await loadGuestStore();
  applyBuddyAutoSchedule(store, true);
  await saveGuestStore(store);
  await syncSessionsRemote(store);
  return store;
}

async function syncSessionsRemote(store: GuestStore): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const nowIso = new Date().toISOString();
    // Drop future planned remote rows so we can re-upsert Buddy's book
    await supabase
      .from("scheduled_sessions")
      .delete()
      .eq("user_id", user.id)
      .eq("status", "planned")
      .gt("scheduled_at", nowIso);

    const upcoming = store.sessions.filter(
      (s) => s.status === "planned" && s.scheduled_at > nowIso,
    );
    if (!upcoming.length) return;
    const { coachSessionsFromStore } = await import("@/lib/coach-state");
    const meta = new Map(coachSessionsFromStore(store, 40).map((c) => [c.id, c]));
    const rows = upcoming.map((s) => ({
      // Same id as on the device → server pushes and on-device reminders
      // share a tag and never show twice.
      id: s.id,
      user_id: user.id,
      user_plan_day_id: null,
      scheduled_at: s.scheduled_at,
      duration_minutes: s.duration_minutes,
      status: s.status,
      is_rest_day: s.is_rest_day,
      is_one_off: s.is_one_off,
      recurrence: s.recurrence,
      notes: s.notes,
      title: meta.get(s.id)?.title ?? null,
      summary: meta.get(s.id)?.summary ?? null,
    }));
    const { error } = await supabase.from("scheduled_sessions").upsert(rows);
    if (error) {
      // Older schema / id clash — retry with the base columns only.
      const base = rows.map((r) => ({
        user_id: r.user_id,
        user_plan_day_id: r.user_plan_day_id,
        scheduled_at: r.scheduled_at,
        duration_minutes: r.duration_minutes,
        status: r.status,
        is_rest_day: r.is_rest_day,
        is_one_off: r.is_one_off,
        recurrence: r.recurrence,
        notes: r.notes,
      }));
      await supabase.from("scheduled_sessions").insert(base);
    }
  } catch (err) {
    console.error("[schedule] remote sync failed", err);
  }
}

export async function addGuestWorkout(workout: GuestWorkoutSession): Promise<{
  store: GuestStore;
  newlyEarned: GuestTrophy[];
}> {
  const store = await loadGuestStore();
  const day = store.plan?.days.find((d) => d.id === workout.user_plan_day_id) ?? null;
  if (!workout.feedback && workout.completed_at) {
    const { next: _next, ...feedback } = sessionFeedbackRules({
      session: toLoggedSessions([workout])[0]!,
      day: day
        ? {
            label: day.label,
            exercises: day.exercises.map((e) => ({
              exercise_id: e.exercise_id,
              sets: e.target_sets,
              reps_min: e.reps_min,
              reps_max: e.reps_max,
              rest_seconds: e.rest_seconds,
              rir: e.rir ?? 2,
            })),
          }
        : workout.extra
          ? { label: workout.day_label ?? "Extra session", exercises: workout.extra.exercises }
          : null,
      history: toLoggedSessions(store.workouts),
      ctx: {
        units: store.profile.units,
        level: store.profile.experience_level,
        goal: store.profile.goal,
      },
      name: store.buddyProfile?.preferred_name,
      style: store.buddyProfile?.coaching_style,
    });
    void _next;
    workout.feedback = feedback;
  }
  if (day && !workout.day_label) workout.day_label = day.label;
  store.workouts.unshift(workout);
  if (workout.scheduled_session_id) {
    const s = store.sessions.find((x) => x.id === workout.scheduled_session_id);
    if (s) s.status = "completed";
  }
  let extraAdjusted = false;
  if (workout.extra) {
    if (store.quickSession) store.quickSession = null;
    // Extra work counts: note it, and ease the next planned session that
    // hits the same muscles within 48 h.
    if (workout.feedback) {
      workout.feedback.highlights = [
        "Extra session — it counts toward this week's training.",
        ...workout.feedback.highlights,
      ].slice(0, 5);
    }
    const nextHit = nextEasedSession(store, workout);
    if (nextHit && workout.feedback) {
      workout.feedback.adjustments = [nextHit, ...workout.feedback.adjustments].slice(0, 5);
      extraAdjusted = true;
    }
  }
  const newlyEarned = evaluateAndApplyTrophies(store);
  const systemChanged = syncTrainingSystem(store);
  await saveGuestStore(store);
  if (newlyEarned.length) await syncCheckInRemote(store);
  if (systemChanged || extraAdjusted) {
    await syncSessionsRemote(store);
  }
  await syncProfileRemote(store);
  return { store, newlyEarned };
}

function nextEasedSession(store: GuestStore, workout: GuestWorkoutSession): string | null {
  const done = new Date(workout.completed_at ?? workout.started_at).getTime();
  const upcoming = store.sessions
    .filter((s) => s.status === "planned" && !s.is_rest_day)
    .filter((s) => {
      const at = new Date(s.scheduled_at).getTime();
      return at > done - 2 * 3_600_000 && at - done <= 48 * 3_600_000;
    })
    .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at));
  for (const s of upcoming) {
    const day = store.plan?.days.find((d) => d.id === s.user_plan_day_id);
    if (!day) continue;
    const adj = extraSessionAdjustment(store, s, day);
    if (!adj) continue;
    const when = formatInTimezone(s.scheduled_at, store.profile.timezone, "EEE");
    return `${when}'s ${day.label} is eased (one fewer set on ${adj.muscles.join(" & ")}) so you recover.`;
  }
  return null;
}

/** Keep (or clear) the on-demand session waiting to be done. */
export async function saveQuickSession(plan: QuickSessionPlan | null): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.quickSession = plan;
  await saveGuestStore(store);
  return store;
}

/** Gear or places changed: keep one default, re-plan if the default's gear moved, sync. */
async function afterGymChange(store: GuestStore): Promise<GuestStore> {
  ensureDefaultPlace(store, uuid);
  const changed = syncTrainingSystem(store);
  await saveGuestStore(store);
  void syncGymsRemote(store);
  if (changed) {
    void syncSessionsRemote(store);
    void syncProfileRemote(store);
  }
  return store;
}

export async function addGuestGym(input: {
  name: string;
  is_home?: boolean;
  notes?: string;
  base_access?: GuestGym["base_access"];
  make_default?: boolean;
}): Promise<GuestStore> {
  const store = await loadGuestStore();
  const name = input.name.trim();
  if (!name) return store;
  const id = uuid();
  if (input.make_default) store.gyms.forEach((g) => (g.is_default = false));
  store.gyms.push({
    id,
    name,
    is_home: Boolean(input.is_home),
    notes: input.notes?.trim() || undefined,
    equipment: [],
    base_access: input.base_access ?? null,
    is_default: Boolean(input.make_default) || store.gyms.length === 0,
  });
  return afterGymChange(store);
}

export async function updateGuestGym(
  gymId: string,
  patch: Partial<Pick<GuestGym, "name" | "is_home" | "notes" | "base_access">>,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const gym = store.gyms.find((g) => g.id === gymId);
  if (!gym) return store;
  if (typeof patch.name === "string" && patch.name.trim()) {
    gym.name = patch.name.trim();
  }
  if (typeof patch.is_home === "boolean") gym.is_home = patch.is_home;
  if (patch.notes !== undefined) {
    gym.notes = patch.notes?.trim() || undefined;
  }
  if (patch.base_access !== undefined) gym.base_access = patch.base_access;
  if (gym.is_default) mirrorDefaultPlaceToProfile(store);
  return afterGymChange(store);
}

/** The weekly program follows the default place. */
export async function setDefaultGym(gymId: string): Promise<GuestStore> {
  const store = await loadGuestStore();
  if (!store.gyms.some((g) => g.id === gymId)) return store;
  store.gyms.forEach((g) => (g.is_default = g.id === gymId));
  mirrorDefaultPlaceToProfile(store);
  return afterGymChange(store);
}

function mirrorDefaultPlaceToProfile(store: GuestStore) {
  const place = store.gyms.find((g) => g.is_default);
  if (!place) return;
  store.profile.training_location = place.is_home ? "home" : "gym";
  if (place.base_access) store.profile.equipment_access = place.base_access;
}

export async function deleteGuestGym(gymId: string): Promise<GuestStore> {
  const store = await loadGuestStore();
  const gym = store.gyms.find((g) => g.id === gymId);
  if (!gym) return store;
  for (const eq of gym.equipment) {
    if (eq.photo_blob_id) delete store.photoBlobs[eq.photo_blob_id];
  }
  store.gyms = store.gyms.filter((g) => g.id !== gymId);
  if (gym.is_default && store.gyms[0]) {
    store.gyms[0].is_default = true;
    mirrorDefaultPlaceToProfile(store);
  }
  return afterGymChange(store);
}

export async function addGymEquipment(
  gymId: string,
  item: {
    name: string;
    category?: string;
    equipment_tags?: string[];
    confirmed?: boolean;
    identified_by_ai?: boolean;
    photoDataUrl?: string | null;
  },
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const gym = store.gyms.find((g) => g.id === gymId);
  if (!gym) return store;
  const name = item.name.trim();
  if (!name) return store;

  let photo_blob_id: string | null = null;
  if (item.photoDataUrl) {
    photo_blob_id = uuid();
    store.photoBlobs[photo_blob_id] = item.photoDataUrl;
  }

  gym.equipment.push({
    id: uuid(),
    name,
    category: normalizeEquipmentCategory(item.category),
    equipment_tags: normalizeEquipmentTags(item.equipment_tags),
    photo_blob_id,
    identified_by_ai: Boolean(item.identified_by_ai),
    confirmed: item.confirmed ?? true,
  });
  return afterGymChange(store);
}

export async function updateGymEquipment(
  gymId: string,
  equipmentId: string,
  patch: Partial<
    Pick<
      GuestEquipment,
      "name" | "category" | "equipment_tags" | "confirmed" | "identified_by_ai"
    >
  >,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const gym = store.gyms.find((g) => g.id === gymId);
  const eq = gym?.equipment.find((e) => e.id === equipmentId);
  if (!eq) return store;
  if (typeof patch.name === "string" && patch.name.trim()) {
    eq.name = patch.name.trim();
  }
  if (patch.category !== undefined) {
    eq.category = normalizeEquipmentCategory(patch.category);
  }
  if (patch.equipment_tags !== undefined) {
    eq.equipment_tags = normalizeEquipmentTags(patch.equipment_tags);
  }
  if (typeof patch.confirmed === "boolean") eq.confirmed = patch.confirmed;
  if (typeof patch.identified_by_ai === "boolean") {
    eq.identified_by_ai = patch.identified_by_ai;
  }
  return afterGymChange(store);
}

export async function deleteGymEquipment(
  gymId: string,
  equipmentId: string,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const gym = store.gyms.find((g) => g.id === gymId);
  if (!gym) return store;
  const eq = gym.equipment.find((e) => e.id === equipmentId);
  if (eq?.photo_blob_id) delete store.photoBlobs[eq.photo_blob_id];
  gym.equipment = gym.equipment.filter((e) => e.id !== equipmentId);
  return afterGymChange(store);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mirror places + gear to the account (same ids as on the device). */
async function syncGymsRemote(store: GuestStore): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const gyms = store.gyms.filter((g) => UUID_RE.test(g.id));
    const ids = gyms.map((g) => g.id);
    const { data: remote } = await supabase.from("gyms").select("id").eq("user_id", user.id);
    const stale = (remote ?? []).map((r) => r.id as string).filter((id) => !ids.includes(id));
    if (stale.length) await supabase.from("gyms").delete().in("id", stale);
    if (!gyms.length) return;
    const { error } = await supabase.from("gyms").upsert(
      gyms.map((g) => ({
        id: g.id,
        user_id: user.id,
        name: g.name,
        is_home: g.is_home,
        notes: g.notes ?? null,
        base_access: g.base_access ?? null,
        is_default: Boolean(g.is_default),
      })),
    );
    if (error) {
      console.error("[gyms] remote sync failed", error.message);
      return;
    }
    const eqs = gyms.flatMap((g) =>
      g.equipment
        .filter((e) => UUID_RE.test(e.id))
        .map((e) => ({
          id: e.id,
          gym_id: g.id,
          name: e.name,
          category: e.category,
          equipment_tags: e.equipment_tags,
          identified_by_ai: e.identified_by_ai,
          confirmed: e.confirmed,
        })),
    );
    const { data: remoteEq } = await supabase.from("gym_equipment").select("id").in("gym_id", ids);
    const keep = new Set(eqs.map((e) => e.id));
    const staleEq = (remoteEq ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
    if (staleEq.length) await supabase.from("gym_equipment").delete().in("id", staleEq);
    if (eqs.length) await supabase.from("gym_equipment").upsert(eqs);
  } catch (err) {
    console.error("[gyms] remote sync failed", err);
  }
}

/** New device: bring saved places + gear down from the account. */
async function pullGymsFromRemote(store: GuestStore, userId: string): Promise<void> {
  if (store.gyms.length) return;
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase
      .from("gyms")
      .select("id, name, is_home, notes, base_access, is_default, gym_equipment(id, name, category, equipment_tags, identified_by_ai, confirmed)")
      .eq("user_id", userId);
    if (!data?.length) return;
    store.gyms = data.map((g) => ({
      id: g.id as string,
      name: g.name as string,
      is_home: Boolean(g.is_home),
      notes: (g.notes as string | null) ?? undefined,
      base_access: (g.base_access as GuestGym["base_access"]) ?? null,
      is_default: Boolean(g.is_default),
      equipment: ((g.gym_equipment as Record<string, unknown>[] | null) ?? []).map((e) => ({
        id: e.id as string,
        name: e.name as string,
        category: (e.category as string) ?? "general",
        equipment_tags: normalizeEquipmentTags(e.equipment_tags),
        photo_blob_id: null,
        identified_by_ai: Boolean(e.identified_by_ai),
        confirmed: e.confirmed !== false,
      })),
    }));
  } catch (err) {
    console.error("[gyms] pull failed", err);
  }
}

async function syncCheckInRemote(store: GuestStore): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { pushCheckInState } = await import("@/lib/check-in-sync");
    await pushCheckInState(store, user.id);
  } catch (err) {
    console.error("[check-in] remote sync failed", err);
  }
}

function evaluateAndApplyTrophies(store: GuestStore): GuestTrophy[] {
  store.checkIn = normalizeCheckInState(store.checkIn);
  const todayKey = localDateKey(store.profile.timezone);
  const newIds = detectNewTrophies({
    state: store.checkIn,
    todayKey,
    workoutsCompleted: store.workouts.length,
  });
  return applyTrophyEarns(store.checkIn, newIds);
}

export async function recordDailyCheckIn(note?: string): Promise<{
  store: GuestStore;
  newlyEarned: GuestTrophy[];
}> {
  const store = await loadGuestStore();
  const todayKey = localDateKey(store.profile.timezone);
  if (store.checkIn.entries.some((e) => e.dateLocal === todayKey)) {
    return { store, newlyEarned: [] };
  }

  const entry = {
    id: uuid(),
    dateLocal: todayKey,
    checkedAt: new Date().toISOString(),
    note: note?.trim() || undefined,
  };
  store.checkIn.entries.unshift(entry);
  // Keep last ~180 days
  store.checkIn.entries = store.checkIn.entries
    .sort((a, b) => b.dateLocal.localeCompare(a.dateLocal))
    .slice(0, 180);

  const newlyEarned = evaluateAndApplyTrophies(store);
  const systemChanged = syncTrainingSystem(store);

  await saveGuestStore(store);
  await syncCheckInRemote(store);
  if (systemChanged) {
    await syncSessionsRemote(store);
    await syncProfileRemote(store);
  }
  return { store, newlyEarned };
}

const PLAN_AFFECTING_KEYS: (keyof GuestProfile)[] = [
  "goal",
  "experience_level",
  "days_per_week",
  "session_length_minutes",
  "preferred_training_times",
  "training_location",
  "injuries_limitations",
  "equipment_access",
  "injury_areas",
  "focus_areas",
  "preferred_split",
  "training_days",
];

function planFingerprint(profile: GuestProfile): string {
  return JSON.stringify([
    profile.goal,
    profile.experience_level,
    profile.days_per_week,
    profile.session_length_minutes,
    profile.training_location,
    (profile.preferred_training_times ?? []).join(","),
    profile.injuries_limitations ?? "",
    profile.equipment_access,
    profile.injury_areas,
    profile.focus_areas,
    profile.preferred_split,
    profile.training_days,
  ]);
}

/** Patch athlete profile; rebuilds plan + schedule when training purpose/prefs change. */
export async function updateGuestProfile(
  patch: Partial<GuestProfile>,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  const before = planFingerprint(store.profile);
  const beforeCountry = store.profile.country_code;
  const beforeGoal = store.profile.goal;
  const merged = { ...store.profile, ...patch };
  if (
    patch.days_per_week !== undefined &&
    patch.training_days === undefined &&
    merged.training_days?.length &&
    merged.training_days.length !== patch.days_per_week
  ) {
    merged.training_days = pickTrainingWeekdays(patch.days_per_week ?? 3);
  }
  store.profile = normalizeProfile(merged);
  // Equipment / location edited in the profile → the default place follows.
  if (patch.equipment_access !== undefined || patch.training_location !== undefined) {
    const place = store.gyms.find((g) => g.is_default);
    if (place) {
      if (patch.equipment_access !== undefined) place.base_access = store.profile.equipment_access ?? place.base_access;
      if (patch.training_location !== undefined) place.is_home = store.profile.training_location === "home";
      void syncGymsRemote(store);
    }
  }

  const planTouched = PLAN_AFFECTING_KEYS.some((k) => patch[k] !== undefined);
  const after = planFingerprint(store.profile);
  const dietInputsChanged =
    store.profile.country_code !== beforeCountry ||
    store.profile.goal !== beforeGoal;

  if (planTouched && before !== after && store.profile.onboarding_completed_at) {
    store.journeySync = undefined;
    // schedule times/days changed → re-book even when the program is unchanged
    applyBuddyAutoSchedule(store, true);
    if (typeof store.profile.days_per_week === "number") {
      store.checkIn.weeklyGoal = Math.min(
        7,
        Math.max(1, store.profile.days_per_week),
      );
    }
    syncTrainingSystem(store);
    ensureWeeklyDietOnStore(store, dietInputsChanged);
    await saveGuestStore(store);
    await syncProfileRemote(store);
    await syncSessionsRemote(store);
    return store;
  }

  if (dietInputsChanged) ensureWeeklyDietOnStore(store, true);
  await saveGuestStore(store);
  await syncProfileRemote(store);
  return store;
}

/** Save / replace the country-aware diet plan (used by Buddy action + weekly ensure). */
export async function saveGuestDietPlan(input: {
  title: string;
  goalNote?: string;
  days: {
    label: string;
    meals: { name: string; items: string[]; notes?: string }[];
  }[];
  shoppingNotes?: string[];
  country_code?: string | null;
  weekKey?: string;
}): Promise<GuestStore> {
  const store = await loadGuestStore();
  const days: GuestDietDay[] = input.days.map((d) => ({
    id: uuid(),
    label: d.label.trim() || "Day",
    meals: d.meals.map(
      (m): GuestDietMeal => ({
        id: uuid(),
        name: m.name.trim() || "Meal",
        items: (m.items ?? []).map((i) => i.trim()).filter(Boolean),
        notes: m.notes?.trim() || undefined,
      }),
    ),
  }));

  const inputs = dietInputsFromStore(store);
  const plan: GuestDietPlan = {
    id: store.dietPlan?.id ?? uuid(),
    targets: computeNutritionTargets(inputs.profile),
    source: "coach",
    fingerprint: inputs.fingerprint,
    preferences: inputs.preferences,
    title: input.title.trim() || "Diet plan",
    goalNote: input.goalNote?.trim() || "",
    country_code:
      input.country_code ?? store.profile.country_code ?? null,
    weekKey:
      input.weekKey ??
      dietWeekKey(store.profile.timezone),
    updated_at: new Date().toISOString(),
    days,
    shoppingNotes: (input.shoppingNotes ?? [])
      .map((s) => s.trim())
      .filter(Boolean),
  };
  store.dietPlan = plan;
  await saveGuestStore(store);
  return store;
}

export async function clearGuestDietPlan(): Promise<GuestStore> {
  const store = await loadGuestStore();
  store.dietPlan = null;
  await saveGuestStore(store);
  return store;
}

/** Explicit training purpose change (goal / days / location / level). */
export async function updateTrainingPurpose(input: {
  goal?: Goal;
  experience_level?: ExperienceLevel;
  days_per_week?: number;
  session_length_minutes?: number;
  training_location?: TrainingLocation;
  training_days?: number[];
  equipment_access?: GuestProfile["equipment_access"];
  injury_areas?: GuestProfile["injury_areas"];
  focus_areas?: GuestProfile["focus_areas"];
  preferred_split?: GuestProfile["preferred_split"];
}): Promise<GuestStore> {
  const clean = Object.fromEntries(
    Object.entries(input).filter(([, v]) => v !== undefined),
  ) as Partial<GuestProfile>;
  if (clean.training_days?.length) {
    clean.days_per_week = clean.training_days.length;
  }
  return updateGuestProfile(clean);
}

async function syncProfileRemote(store: GuestStore): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const p = store.profile;
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name:
          store.buddyProfile?.preferred_name?.trim() || p.display_name,
        timezone: p.timezone,
        experience_level: p.experience_level,
        goal: p.goal,
        days_per_week: p.days_per_week,
        session_length_minutes: p.session_length_minutes,
        preferred_training_times: p.preferred_training_times,
        injuries_limitations: p.injuries_limitations,
        training_location: p.training_location,
        units: p.units,
        travel_minutes: p.travel_minutes,
        country_code: p.country_code,
        height_cm: p.height_cm,
        weight_kg: p.weight_kg,
        age_years: p.age_years,
        sex: p.sex,
        buddy_profile: store.buddyProfile ?? null,
      })
      .eq("id", user.id);
    if (error) console.error("[profile] remote sync failed", error.message);
    const { coachStateForRemote } = await import("@/lib/coach-state");
    const { error: extraError } = await supabase
      .from("profiles")
      .update({
        equipment_access: p.equipment_access,
        injury_areas: p.injury_areas,
        focus_areas: p.focus_areas,
        preferred_split: p.preferred_split,
        training_days: p.training_days,
        coach_state: coachStateForRemote(store),
      })
      .eq("id", user.id);
    if (extraError) console.warn("[profile] training prefs sync skipped", extraError.message);
  } catch (err) {
    console.error("[profile] remote sync failed", err);
  }
}

export async function updateCheckInGoals(input: {
  weeklyGoal?: number;
  streakGoal?: number;
}): Promise<GuestStore> {
  const store = await loadGuestStore();
  if (typeof input.weeklyGoal === "number") {
    store.checkIn.weeklyGoal = Math.min(7, Math.max(1, Math.round(input.weeklyGoal)));
  }
  if (typeof input.streakGoal === "number") {
    store.checkIn.streakGoal = Math.min(365, Math.max(7, Math.round(input.streakGoal)));
  }
  await saveGuestStore(store);
  await syncCheckInRemote(store);
  return store;
}

/** @deprecated Trophies auto-award; kept as no-op for old callers. */
export async function claimCheckInReward(): Promise<GuestStore> {
  return loadGuestStore();
}

/**
 * Pull a signed-in account's training profile into local guest state so
 * returning users skip onboarding on a new device.
 * Never overwrites a local profile that already finished onboarding.
 */
export async function hydrateAccountFromRemote(
  userId: string,
): Promise<GuestStore> {
  const store = await loadGuestStore();
  if (store.profile.onboarding_completed_at) {
    return store;
  }

  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return store;

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "display_name, timezone, experience_level, goal, days_per_week, session_length_minutes, preferred_training_times, injuries_limitations, training_location, units, travel_minutes, country_code, height_cm, weight_kg, age_years, sex, onboarding_completed_at, buddy_profile",
      )
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("[account] pull profile failed", error.message);
      return store;
    }
    if (!data?.onboarding_completed_at || !data.experience_level) {
      return store;
    }

    store.profile = normalizeProfile({
      ...store.profile,
      display_name:
        (data.display_name as string | null)?.trim() ||
        store.profile.display_name,
      timezone: (data.timezone as string) || store.profile.timezone,
      experience_level: data.experience_level as GuestProfile["experience_level"],
      goal: (data.goal as GuestProfile["goal"]) ?? store.profile.goal,
      days_per_week:
        data.days_per_week != null
          ? Number(data.days_per_week)
          : store.profile.days_per_week,
      session_length_minutes:
        data.session_length_minutes != null
          ? Number(data.session_length_minutes)
          : store.profile.session_length_minutes,
      preferred_training_times: Array.isArray(data.preferred_training_times)
        ? (data.preferred_training_times as string[])
        : store.profile.preferred_training_times,
      injuries_limitations:
        (data.injuries_limitations as string | null) ??
        store.profile.injuries_limitations,
      training_location:
        (data.training_location as GuestProfile["training_location"]) ??
        store.profile.training_location,
      units: (data.units as GuestProfile["units"]) ?? store.profile.units,
      travel_minutes:
        data.travel_minutes != null
          ? Number(data.travel_minutes)
          : store.profile.travel_minutes,
      country_code:
        (data.country_code as string | null) ?? store.profile.country_code,
      height_cm:
        data.height_cm != null ? Number(data.height_cm) : store.profile.height_cm,
      weight_kg:
        data.weight_kg != null ? Number(data.weight_kg) : store.profile.weight_kg,
      age_years:
        data.age_years != null ? Number(data.age_years) : store.profile.age_years,
      sex: (data.sex as GuestProfile["sex"]) ?? store.profile.sex,
      onboarding_completed_at: data.onboarding_completed_at as string,
    });

    const { data: extra } = await supabase
      .from("profiles")
      .select("equipment_access, injury_areas, focus_areas, preferred_split, training_days")
      .eq("id", userId)
      .maybeSingle();
    if (extra) {
      store.profile = normalizeProfile({
        ...store.profile,
        equipment_access:
          (extra.equipment_access as GuestProfile["equipment_access"]) ?? store.profile.equipment_access,
        injury_areas: (extra.injury_areas as GuestProfile["injury_areas"]) ?? store.profile.injury_areas,
        focus_areas: (extra.focus_areas as GuestProfile["focus_areas"]) ?? store.profile.focus_areas,
        preferred_split:
          (extra.preferred_split as GuestProfile["preferred_split"]) ?? store.profile.preferred_split,
        training_days: (extra.training_days as number[]) ?? store.profile.training_days,
      });
    }

    if (data.buddy_profile && typeof data.buddy_profile === "object") {
      store.buddyProfile = normalizeBuddyProfile(
        data.buddy_profile as BuddyAthleteProfile,
      );
      if (store.buddyProfile.preferred_name.trim()) {
        store.profile.display_name = store.buddyProfile.preferred_name.trim();
      }
    }

    if (typeof store.profile.days_per_week === "number") {
      store.checkIn.weeklyGoal = Math.min(
        7,
        Math.max(1, store.profile.days_per_week),
      );
    }

    store.journeySync = undefined;
    await pullGymsFromRemote(store, userId);
    ensureDefaultPlace(store, uuid);
    syncTrainingSystem(store);
    ensureWeeklyDietOnStore(store, true);
    if (store.buddyProfile?.intro_completed_at) {
      applyBuddyAutoSchedule(store, true);
    }
    await saveGuestStore(store);
    return store;
  } catch (err) {
    console.error("[account] pull profile failed", err);
    return store;
  }
}

/** Hydrate local check-in from DB when signed in; upload local-only days once. */
export async function hydrateCheckInFromRemote(
  userId: string,
  opts?: { pushLocal?: boolean },
): Promise<GuestStore> {
  const store = await loadGuestStore();
  await pullBodyMetricsFromRemote(store, userId);
  const { pullCheckInState, mergeCheckInState, pushCheckInState } = await import(
    "@/lib/check-in-sync"
  );
  const remote = await pullCheckInState(userId);
  const shouldPush = opts?.pushLocal !== false;

  if (!remote) {
    if (shouldPush && (store.checkIn.entries.length || store.checkIn.points > 0)) {
      await pushCheckInState(store, userId);
    }
    await saveGuestStore(store);
    return store;
  }

  const beforeDates = new Set(remote.entries.map((e) => e.dateLocal));
  store.checkIn = normalizeCheckInState(mergeCheckInState(store.checkIn, remote));
  await saveGuestStore(store);

  const hasLocalOnly = store.checkIn.entries.some((e) => !beforeDates.has(e.dateLocal));
  const progressAhead =
    store.checkIn.points > remote.points ||
    (store.checkIn.trophies?.length ?? 0) > (remote.trophies?.length ?? 0) ||
    store.checkIn.claimedRewardIds.length > remote.claimedRewardIds.length;
  if (shouldPush && (hasLocalOnly || progressAhead)) {
    await pushCheckInState(store, userId);
  }
  return store;
}

async function pullBodyMetricsFromRemote(
  store: GuestStore,
  userId: string,
): Promise<void> {
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase
      .from("profiles")
      .select(
        "height_cm, weight_kg, age_years, sex, injuries_limitations, units, timezone, country_code",
      )
      .eq("id", userId)
      .maybeSingle();
    if (!data) return;

    // Prefer remote body metrics when present; keep local if remote empty
    store.profile = normalizeProfile({
      ...store.profile,
      height_cm:
        data.height_cm != null ? Number(data.height_cm) : store.profile.height_cm,
      weight_kg:
        data.weight_kg != null ? Number(data.weight_kg) : store.profile.weight_kg,
      age_years:
        data.age_years != null ? Number(data.age_years) : store.profile.age_years,
      sex: (data.sex as GuestProfile["sex"]) ?? store.profile.sex,
      injuries_limitations:
        data.injuries_limitations ?? store.profile.injuries_limitations,
      units: (data.units as GuestProfile["units"]) ?? store.profile.units,
      timezone: data.timezone || store.profile.timezone,
      country_code:
        (data as { country_code?: string | null }).country_code ??
        store.profile.country_code,
    });
  } catch (err) {
    console.error("[profile] pull body metrics failed", err);
  }
}