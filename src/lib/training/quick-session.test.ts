import { describe, expect, it } from "vitest";
import { EXERCISE_BY_ID, equipmentForAccess, exerciseFits } from "./library";
import {
  buildQuickSession,
  fatigueCheck,
  parseQuickIntent,
  quickMinutes,
  validateAiQuickSession,
} from "./quick-session";
import { extraSessionAdjustment, targetsForDay } from "./store";
import type { LoggedSession, QuickSessionRequest, TrainingProfile } from "./types";
import { defaultStore } from "@/lib/guest/repository";
import type { GuestPlanDay, GuestScheduledSession, GuestWorkoutSession } from "@/lib/guest/types";

const profile: TrainingProfile = {
  goal: "muscle",
  experience_level: "intermediate",
  days_per_week: 4,
  session_length_minutes: 60,
  training_location: "gym",
  equipment_access: "full_gym",
  injury_areas: [],
  focus_areas: [],
  preferred_split: "auto",
  training_days: [],
  units: "metric",
};

const chestShoulders: QuickSessionRequest = {
  focus: ["chest", "shoulders"],
  minutes: 45,
  equipment_access: "full_gym",
  training_location: "gym",
  partner: false,
};

const primary = (id: string) => EXERCISE_BY_ID.get(id)!.muscle_groups[0];

describe("quick session (rules)", () => {
  it("hits the chosen muscles and fits the time", () => {
    const s = buildQuickSession({ profile, request: chestShoulders, seed: "t" });
    expect(s.source).toBe("rules");
    expect(s.exercises.length).toBeGreaterThanOrEqual(4);
    const prim = s.exercises.map((e) => primary(e.exercise_id));
    expect(prim).toContain("chest");
    expect(prim).toContain("shoulders");
    expect(s.est_minutes).toBeLessThanOrEqual(48);
    expect(s.est_minutes).toBeGreaterThanOrEqual(30);
    // compounds first
    expect(EXERCISE_BY_ID.get(s.exercises[0]!.exercise_id)!.compound).toBe(true);
  });

  it("respects equipment and injuries", () => {
    const s = buildQuickSession({
      profile: { ...profile, injury_areas: ["shoulder"] },
      request: { ...chestShoulders, equipment_access: "dumbbells", training_location: "home" },
      seed: "t",
    });
    const tags = equipmentForAccess("dumbbells", "home");
    for (const e of s.exercises) {
      const ex = EXERCISE_BY_ID.get(e.exercise_id)!;
      expect(exerciseFits(ex, tags)).toBe(true);
      expect(ex.avoid).not.toContain("shoulder");
    }
  });

  it("partner mode costs more time per set and adds a tip", () => {
    const solo = buildQuickSession({ profile, request: chestShoulders, seed: "p" });
    const duo = buildQuickSession({ profile, request: { ...chestShoulders, partner: true }, seed: "p" });
    expect(quickMinutes(solo.exercises, true)).toBeGreaterThanOrEqual(quickMinutes(solo.exercises, false));
    expect(duo.est_minutes).toBeLessThanOrEqual(48);
    expect(duo.notes.join(" ")).toMatch(/alternate sets/i);
  });
});

describe("fatigue check", () => {
  const now = new Date("2026-12-10T16:00:00Z");
  const yesterday: LoggedSession = {
    id: "w1",
    started_at: "2026-12-09T17:00:00Z",
    completed_at: "2026-12-09T18:00:00Z",
    sets: [1, 2, 3, 4].map((n) => ({ exercise_id: "ex-bench", set_number: n, reps: 8, weight_kg: 60 })),
  };
  it("flags muscles trained in the last 48h but still builds the session", () => {
    const f = fatigueCheck([yesterday], ["chest", "shoulders"], now);
    expect(f.map((x) => x.muscle)).toContain("chest");
    expect(f[0]!.hours_ago).toBe(22);
    const s = buildQuickSession({ profile, request: chestShoulders, fatigue: f, seed: "t" });
    expect(s.exercises.length).toBeGreaterThan(0);
    expect(s.notes[0]).toMatch(/chest/);
  });
  it("ignores older work", () => {
    expect(fatigueCheck([yesterday], ["chest"], new Date("2026-12-12T20:00:00Z"))).toHaveLength(0);
  });
});

describe("AI quick session validation", () => {
  it("accepts a good reply, swaps disallowed moves and keeps focus", () => {
    const json = {
      label: "Chest & Shoulders",
      exercises: [
        { id: "ex-bench", sets: 4, reps: [6, 10], rest: 120 },
        { id: "ex-db-shoulder-press", sets: 3, reps: [8, 12], rest: 90 },
        { id: "ex-incline-db-press", sets: 3, reps: [8, 12], rest: 90 },
        { id: "ex-lateral-raise", sets: 3, reps: [12, 15], rest: 60 },
      ],
      tip: "Control the lowering on every press.",
    };
    const s = validateAiQuickSession({ json, profile, request: chestShoulders, fatigue: [] })!;
    expect(s).not.toBeNull();
    expect(s.source).toBe("ai");
    expect(s.exercises[0]!.exercise_id).toBe("ex-bench");
    expect(s.est_minutes).toBeLessThanOrEqual(48);
  });
  it("rejects an off-target reply (falls back to rules)", () => {
    const json = {
      exercises: [
        { id: "ex-squat", sets: 3, reps: [6, 8] },
        { id: "ex-leg-press", sets: 3, reps: [10, 12] },
        { id: "ex-goblet-squat", sets: 3, reps: [10, 12] },
        { id: "ex-lateral-raise", sets: 3, reps: [12, 15] },
      ],
    };
    expect(validateAiQuickSession({ json, profile, request: chestShoulders, fatigue: [] })).toBeNull();
  });
  it("rejects junk", () => {
    expect(validateAiQuickSession({ json: { exercises: [{ id: "nope" }] }, profile, request: chestShoulders, fatigue: [] })).toBeNull();
  });
});

describe("chat intent", () => {
  it("parses a typed request", () => {
    expect(parseQuickIntent("plan me a chest and shoulders session now, 45 min")).toEqual({
      focus: ["chest", "shoulders"],
      minutes: 45,
      partner: false,
    });
    const p = parseQuickIntent("going to the gym right now with my friend, give me a back and arms workout, an hour");
    expect(p?.focus).toEqual(["back", "arms"]);
    expect(p?.minutes).toBe(60);
    expect(p?.partner).toBe(true);
  });
  it("ignores normal chat", () => {
    expect(parseQuickIntent("how was my chest progress last week?")).toBeNull();
    expect(parseQuickIntent("what should I eat today")).toBeNull();
  });
});

describe("extra session eases the next planned one", () => {
  const day: GuestPlanDay = {
    id: "d1",
    sort_order: 1,
    label: "Upper A",
    focus: "Chest · Back",
    exercises: [
      { id: "r1", exercise_id: "ex-bench", sort_order: 1, target_sets: 3, reps_min: 6, reps_max: 10, rest_seconds: 120, rir: 2 },
      { id: "r2", exercise_id: "ex-lat-pulldown", sort_order: 2, target_sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90, rir: 2 },
    ],
  };
  const session: GuestScheduledSession = {
    id: "s1",
    user_plan_day_id: "d1",
    scheduled_at: "2026-12-11T17:00:00Z",
    duration_minutes: 60,
    status: "planned",
    is_rest_day: false,
    is_one_off: false,
    recurrence: null,
  };
  const extra: GuestWorkoutSession = {
    id: "w-extra",
    user_plan_day_id: null,
    scheduled_session_id: null,
    started_at: "2026-12-10T16:00:00Z",
    completed_at: "2026-12-10T17:00:00Z",
    day_label: "Chest & Shoulders",
    sets: [1, 2, 3, 4].map((n) => ({ id: `s${n}`, exercise_id: "ex-bench", set_number: n, reps: 8, weight_kg: 60 })),
    extra: { focus: ["chest", "shoulders"], exercises: [] },
  };

  it("lightens overlapping lifts with a reason", () => {
    const store = { ...defaultStore(), workouts: [extra] };
    const adj = extraSessionAdjustment(store, session, day)!;
    expect(adj).not.toBeNull();
    expect(adj.exerciseIds).toEqual(["ex-bench"]);
    expect(adj.reason).toMatch(/chest/);
    const eased = targetsForDay(store, day, new Date("2026-12-11T12:00:00Z"), session);
    const plain = targetsForDay(store, day, new Date("2026-12-11T12:00:00Z"));
    expect(eased.get("ex-bench")!.sets).toBe(Math.max(2, plain.get("ex-bench")!.sets - 1));
    expect(eased.get("ex-bench")!.reason).toMatch(/extra session/i);
    expect(eased.get("ex-lat-pulldown")!.sets).toBe(plain.get("ex-lat-pulldown")!.sets);
  });

  it("leaves sessions more than 48h later alone", () => {
    const store = { ...defaultStore(), workouts: [extra] };
    expect(extraSessionAdjustment(store, { ...session, scheduled_at: "2026-12-13T17:00:00Z" }, day)).toBeNull();
  });
});

describe("short AI replies", () => {
  it("are topped up toward the time budget, fatigue still eases recovering muscles", () => {
    const json = {
      exercises: [
        { id: "ex-bench", sets: 3, reps: [8, 10], rest: 120 },
        { id: "ex-db-shoulder-press", sets: 3, reps: [8, 10], rest: 120 },
        { id: "ex-lateral-raise", sets: 3, reps: [12, 15], rest: 75 },
      ],
    };
    const plain = validateAiQuickSession({ json, profile, request: chestShoulders, fatigue: [] })!;
    expect(plain.est_minutes).toBeGreaterThanOrEqual(37);
    expect(plain.est_minutes).toBeLessThanOrEqual(48);
    const tired = validateAiQuickSession({
      json,
      profile,
      request: chestShoulders,
      fatigue: [{ muscle: "chest", sets: 4, hours_ago: 20 }],
    })!;
    expect(tired.exercises.find((e) => e.exercise_id === "ex-bench")!.sets).toBeLessThan(
      plain.exercises.find((e) => e.exercise_id === "ex-bench")!.sets,
    );
  });
});
